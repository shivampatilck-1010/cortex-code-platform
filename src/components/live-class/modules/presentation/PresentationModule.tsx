import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { useFollowTeacher } from '@/context/FollowTeacherContext';
import {
  PresentationDeck,
  Slide,
  AnnotationTool,
  SlideAnnotation,
  PresentationSyncMessage,
} from '@/types/presentation';
import {
  DEFAULT_PRESENTATION_DECK,
  createNewBlankSlide,
} from './presentationDefaults';
import {
  loadPresentationDeck,
  savePresentationDeck,
  loadPresentationFromServer,
  savePresentationToServer,
} from './presentationPersistence';
import { SlideThumbnailList } from './SlideThumbnailList';
import { SlideEditorDrawer } from './SlideEditorDrawer';
import { SlideAnnotationCanvas } from './SlideAnnotationCanvas';
import { PresentationImportModal } from './PresentationImportModal';
import {
  ChevronLeft,
  ChevronRight,
  Pointer,
  PenTool,
  RotateCcw,
  Maximize,
  Minimize,
  Radio,
  Upload,
  Layers,
  FileText,
  Sliders,
  Check,
  Undo2,
} from 'lucide-react';

const DEFAULT_SLIDE: Slide = {
  id: 'slide-default',
  title: 'Overview',
  subtitle: 'Interactive Course Presentation',
  bullets: [],
  annotations: { strokes: [] },
  createdAt: 0,
  updatedAt: 0,
};

export const PresentationModule: React.FC = () => {
  const { userRole, showToast, session, activeModule, signalingClient, liveSessionToken } = useClassroom();
  const { teacherActivity, followMode, broadcastTeacherActivity } = useFollowTeacher();

  const isTeacher = userRole === 'teacher';
  const isStudent = userRole === 'student';

  // DOM Refs
  const containerRef = useRef<HTMLDivElement | null>(null);
  const slideRef = useRef<HTMLDivElement | null>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const lastBroadcastTimeRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasWsDeckUpdateRef = useRef<boolean>(false);
  const laserSourceRef = useRef<'ws' | 'context' | null>(null);

  // Deck State
  const classroomId = session?.id || '';
  const [deck, setDeck] = useState<PresentationDeck>(() => loadPresentationDeck(session?.id || ''));
  const [saveStatus, setSaveStatus] = useState<'Saved' | 'Saving...' | 'Save failed'>('Saved');
  const versionRef = useRef<number>(1);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      if (rafIdRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  // Server presentation load on mount (never overwrite newer WS deck state)
  useEffect(() => {
    if (!classroomId || typeof window === 'undefined') return;
    let isMounted = true;
    loadPresentationFromServer(classroomId, classroomId, liveSessionToken).then((serverData) => {
      if (!isMounted || !serverData || hasWsDeckUpdateRef.current) return;
      versionRef.current = serverData.version;
      if (serverData.deck && Array.isArray(serverData.deck.slides) && serverData.deck.slides.length > 0) {
        setDeck(serverData.deck);
      }
    });
    return () => { isMounted = false; };
  }, [classroomId, liveSessionToken]);

  // Annotation and Pointer Tool State
  const [activeTool, setActiveTool] = useState<AnnotationTool>('none');
  const [penColor, setPenColor] = useState<string>('#06B6D4');
  const [penWidth, setPenWidth] = useState<number>(2);

  // Laser Pointer State
  const [laserPos, setLaserPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isPointerOverSlide, setIsPointerOverSlide] = useState(false);

  // Remote synchronized pointer for students
  const [remoteLaserPos, setRemoteLaserPos] = useState<{ x: number; y: number } | null>(null);
  const [isRemoteLaserActive, setIsRemoteLaserActive] = useState(false);
  const [remoteLaserSlideIndex, setRemoteLaserSlideIndex] = useState<number | null>(null);

  // UI Panels State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(true);

  // Fullscreen State
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isFullscreenFallback, setIsFullscreenFallback] = useState(false);

  // Derived Active Slide
  const currentSlideIndex = useMemo(() => {
    if (!deck?.slides || !Array.isArray(deck.slides)) return 0;
    const idx = deck.slides.findIndex((s) => s.id === deck.activeSlideId);
    return idx >= 0 ? idx : 0;
  }, [deck?.slides, deck?.activeSlideId]);

  const currentSlide = (deck?.slides && deck.slides[currentSlideIndex]) || deck?.slides?.[0] || DEFAULT_SLIDE;

  // Laser active flag for backward compatibility and styling
  const isLaserActive = activeTool === 'laser';

  // Debounced persistence helper
  const triggerSave = useCallback((newDeck: PresentationDeck) => {
    hasWsDeckUpdateRef.current = true;
    setSaveStatus('Saving...');
    if (isTeacher && signalingClient) {
      const idx = Math.max(0, newDeck.slides.findIndex((s) => s.id === newDeck.activeSlideId));
      signalingClient.emitClassroomEvent('PRESENTATION_STATE_SYNC', {
        currentSlideIndex: idx,
        deck: newDeck,
      }, { requiresTeacher: true });
    }
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(async () => {
      const ok = savePresentationDeck(newDeck, classroomId);
      const savedSlideIdx = Math.max(0, newDeck.slides.findIndex((s) => s.id === newDeck.activeSlideId));
      if (classroomId && isTeacher) {
        const res = await savePresentationToServer(
          classroomId,
          classroomId,
          newDeck,
          savedSlideIdx,
          true,
          versionRef.current,
          liveSessionToken
        );
        if (res.success && res.version) {
          versionRef.current = res.version;
          setSaveStatus('Saved');
        } else {
          setSaveStatus('Save failed');
          showToast('Failed to sync presentation changes to server');
        }
      } else {
        setSaveStatus(ok ? 'Saved' : 'Save failed');
      }
    }, 400);
  }, [classroomId, isTeacher, signalingClient, liveSessionToken, showToast]);

  // Initialize cross-tab / cross-window BroadcastChannel for real-time synchronization
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('cortex_presentation_sync');
        broadcastChannelRef.current = channel;

        channel.onmessage = (event: MessageEvent<PresentationSyncMessage>) => {
          const msg = event.data;
          if (!msg || msg.sessionId !== session?.id) return;

          if (msg.type === 'SLIDE_CHANGE') {
            if (isStudent && followMode === 'following') {
              setDeck((prev) => {
                const targetSlide = prev.slides[msg.slideIndex];
                if (targetSlide) {
                  return { ...prev, activeSlideId: targetSlide.id };
                }
                return prev;
              });
              setRemoteLaserSlideIndex(msg.slideIndex);
            }
          } else if (msg.type === 'LASER_MOVE') {
            if (isStudent) {
              laserSourceRef.current = 'ws';
              setRemoteLaserSlideIndex(msg.slideIndex);
              setIsRemoteLaserActive(msg.laserActive);
              if (msg.laserPos) {
                setRemoteLaserPos(msg.laserPos);
              }
            }
          } else if (msg.type === 'LASER_TOGGLE') {
            if (isStudent) {
              laserSourceRef.current = 'ws';
              setIsRemoteLaserActive(msg.laserActive);
              if (!msg.laserActive) {
                setRemoteLaserPos(null);
              }
            }
          }
        };

        return () => {
          channel.close();
          broadcastChannelRef.current = null;
        };
      } catch {
        // Safe fallback if BroadcastChannel restricted in environment
      }
    }
  }, [session?.id, isStudent, followMode]);

  // Network WebSocket sync for cross-device slide, annotation, and laser synchronization
  useEffect(() => {
    if (!signalingClient) return;
    const unsub = signalingClient.onMessage((envelope) => {
      if (!envelope) return;
      if (envelope.type === 'SESSION_HYDRATION_SNAPSHOT') {
        const pres = (envelope.payload as any)?.presentation;
        if (!pres) return;
        hasWsDeckUpdateRef.current = true;
        if (pres.deck && Array.isArray(pres.deck.slides) && pres.deck.slides.length > 0) {
          setDeck((prev) => {
            const targetSlide =
              typeof pres.activeSlideIndex === 'number' && pres.deck.slides[pres.activeSlideIndex]
                ? pres.deck.slides[pres.activeSlideIndex].id
                : pres.deck.activeSlideId || prev.activeSlideId;
            return { ...pres.deck, activeSlideId: targetSlide };
          });
        } else if (isStudent && typeof pres.activeSlideIndex === 'number') {
          setDeck((prev) => {
            const targetSlide = prev.slides?.[pres.activeSlideIndex];
            return targetSlide ? { ...prev, activeSlideId: targetSlide.id } : prev;
          });
        }
        if (isStudent && typeof pres.activeSlideIndex === 'number') {
          setRemoteLaserSlideIndex(pres.activeSlideIndex);
        }
        if (isStudent && pres.laserActive && pres.laserPos) {
          laserSourceRef.current = 'ws';
          setIsRemoteLaserActive(true);
          setRemoteLaserPos(pres.laserPos);
        }
        return;
      }

      if (envelope.type !== 'CLASSROOM_EVENT') return;
      const eventName = envelope.payload?.eventName;
      const data = envelope.payload?.data;

      if (eventName === 'SLIDE_CHANGED' && typeof data?.slideIndex === 'number') {
        hasWsDeckUpdateRef.current = true;
        if (isStudent && followMode === 'following') {
          setDeck((prev) => {
            const targetSlide = prev.slides?.[data.slideIndex];
            return targetSlide ? { ...prev, activeSlideId: targetSlide.id } : prev;
          });
          setRemoteLaserSlideIndex(data.slideIndex);
        }
      } else if (eventName === 'PRESENTATION_STATE_SYNC' && data) {
        hasWsDeckUpdateRef.current = true;
        if (isStudent && data.deck && Array.isArray(data.deck.slides) && data.deck.slides.length > 0) {
          setDeck(data.deck);
        } else if (isStudent && followMode === 'following' && typeof data.currentSlideIndex === 'number') {
          setDeck((prev) => {
            const targetSlide = prev.slides?.[data.currentSlideIndex];
            return targetSlide ? { ...prev, activeSlideId: targetSlide.id } : prev;
          });
        }
      } else if (eventName === 'LASER_MOVED' && data) {
        if (isStudent) {
          laserSourceRef.current = 'ws';
          if (typeof data.slideIndex === 'number') {
            setRemoteLaserSlideIndex(data.slideIndex);
          }
          const active = Boolean(data.active);
          setIsRemoteLaserActive(active);
          if (active && data.position) {
            setRemoteLaserPos(data.position);
          } else if (!active) {
            setRemoteLaserPos(null);
          }
        }
      }
    });
    return () => unsub();
  }, [signalingClient, isStudent, followMode]);

  // Synchronize student slide from FollowTeacherContext in single-window/test contexts
  useEffect(() => {
    if (isStudent && followMode === 'following') {
      if (teacherActivity.module === 'presentation' && teacherActivity.cursorPosition?.slideIndex !== undefined) {
        const targetIndex = teacherActivity.cursorPosition.slideIndex;
        const totalSlides = deck?.slides?.length ?? 0;
        if (targetIndex >= 0 && targetIndex < totalSlides && targetIndex !== currentSlideIndex) {
          const targetSlide = deck?.slides?.[targetIndex];
          if (targetSlide) {
            setDeck((prev) => ({ ...prev, activeSlideId: targetSlide.id }));
          }
        }
      }
    }
  }, [isStudent, followMode, teacherActivity, currentSlideIndex, deck.slides]);

  // Synchronize student laser pointer from FollowTeacherContext without clobbering WS laser stream
  useEffect(() => {
    if (isStudent) {
      if (
        teacherActivity.module === 'presentation' &&
        teacherActivity.cursorPosition?.laserActive &&
        teacherActivity.cursorPosition?.slideIndex === currentSlideIndex &&
        teacherActivity.cursorPosition.laserX !== undefined &&
        teacherActivity.cursorPosition.laserY !== undefined
      ) {
        laserSourceRef.current = 'context';
        setIsRemoteLaserActive(true);
        setRemoteLaserPos({
          x: teacherActivity.cursorPosition.laserX,
          y: teacherActivity.cursorPosition.laserY,
        });
        setRemoteLaserSlideIndex(teacherActivity.cursorPosition.slideIndex);
      } else if (teacherActivity.module !== 'presentation' || laserSourceRef.current === 'context') {
        laserSourceRef.current = null;
        setIsRemoteLaserActive(false);
        setRemoteLaserPos(null);
      }
    }
  }, [isStudent, teacherActivity, currentSlideIndex]);

  // Handle Fullscreen API state changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNativeFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );

      setIsFullscreen(isNativeFs);
      if (!isNativeFs) {
        setIsFullscreenFallback(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, []);

  // Broadcast laser pointer updates
  const broadcastLaserUpdate = useCallback(
    (active: boolean, pos?: { x: number; y: number }) => {
      if (!active && rafIdRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      const now = Date.now();
      if (!active || now - lastBroadcastTimeRef.current >= 30) {
        lastBroadcastTimeRef.current = now;

        broadcastTeacherActivity({
          module: 'presentation',
          subLocation: `Slide ${currentSlideIndex + 1}: ${deck.slides[currentSlideIndex]?.title || ''}`,
          cursorPosition: {
            slideIndex: currentSlideIndex,
            laserX: pos?.x,
            laserY: pos?.y,
            laserActive: active,
          },
        });

        if (signalingClient) {
          signalingClient.emitClassroomEvent('LASER_MOVED', {
            position: pos || { x: 50, y: 50 },
            active,
            slideIndex: currentSlideIndex,
          }, { requiresTeacher: true });
        }

        if (broadcastChannelRef.current) {
          try {
            broadcastChannelRef.current.postMessage({
              type: active ? 'LASER_MOVE' : 'LASER_TOGGLE',
              sessionId: session?.id || classroomId || 'live',
              slideIndex: currentSlideIndex,
              laserActive: active,
              laserPos: pos,
              timestamp: now,
            });
          } catch {}
        }
      }
    },
    [broadcastTeacherActivity, currentSlideIndex, deck.slides, session?.id, classroomId, signalingClient]
  );

  // Broadcast slide changes
  const broadcastSlideChange = useCallback(
    (slideIdx: number, slideTitle?: string, slideId?: string) => {
      if (rafIdRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (isTeacher) {
        const targetSlide = deck.slides[slideIdx];
        broadcastTeacherActivity({
          module: 'presentation',
          subLocation: `Slide ${slideIdx + 1}: ${slideTitle ?? targetSlide?.title ?? ''}`,
          cursorPosition: {
            slideIndex: slideIdx,
            laserActive: false,
          },
        });

        if (signalingClient) {
          signalingClient.emitClassroomEvent('SLIDE_CHANGED', {
            slideIndex: slideIdx,
            slideId: slideId ?? targetSlide?.id,
          }, { requiresTeacher: true });
        }

        if (broadcastChannelRef.current) {
          try {
            broadcastChannelRef.current.postMessage({
              type: 'SLIDE_CHANGE',
              sessionId: session?.id || classroomId || 'live',
              slideIndex: slideIdx,
              laserActive: false,
              timestamp: Date.now(),
            });
          } catch {}
        }
      }
    },
    [isTeacher, broadcastTeacherActivity, deck.slides, session?.id, classroomId, signalingClient]
  );

  // Slide Navigation Handlers (Instructor-driven)
  const handleNextSlide = () => {
    if (!isTeacher) return;
    const totalSlides = deck?.slides?.length ?? 0;
    if (currentSlideIndex < totalSlides - 1) {
      const nextIndex = currentSlideIndex + 1;
      const nextSlide = deck?.slides?.[nextIndex];
      if (nextSlide) {
        setDeck((prev) => ({ ...prev, activeSlideId: nextSlide.id }));
        setIsPointerOverSlide(false);
        broadcastSlideChange(nextIndex);
      }
    }
  };

  const handlePrevSlide = () => {
    if (!isTeacher) return;
    if (currentSlideIndex > 0) {
      const prevIndex = currentSlideIndex - 1;
      const prevSlide = deck?.slides?.[prevIndex];
      if (prevSlide) {
        setDeck((prev) => ({ ...prev, activeSlideId: prevSlide.id }));
        setIsPointerOverSlide(false);
        broadcastSlideChange(prevIndex);
      }
    }
  };

  const handleSelectSlide = (slideId: string) => {
    if (!isTeacher) return;
    const currentSlides = deck?.slides || [];
    const idx = currentSlides.findIndex((s) => s.id === slideId);
    if (idx >= 0 && idx !== currentSlideIndex) {
      setDeck((prev) => ({ ...prev, activeSlideId: slideId }));
      setIsPointerOverSlide(false);
      broadcastSlideChange(idx);
    }
  };

  // Slide Management Handlers
  const handleAddSlide = () => {
    const currentSlides = deck?.slides || [];
    const newSlide = createNewBlankSlide(currentSlides.length + 1);
    const insertIndex = currentSlideIndex + 1;
    const nextSlides = [
      ...currentSlides.slice(0, insertIndex),
      newSlide,
      ...currentSlides.slice(insertIndex),
    ];
    const newDeck: PresentationDeck = {
      ...deck,
      slides: nextSlides,
      activeSlideId: newSlide.id,
    };
    setDeck(newDeck);
    triggerSave(newDeck);
    broadcastSlideChange(insertIndex, newSlide.title, newSlide.id);
    showToast(`Added Slide ${insertIndex + 1}`);
  };

  const handleDuplicateSlide = (slideId: string) => {
    const currentSlides = deck?.slides || [];
    const idx = currentSlides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;

    const sourceSlide = currentSlides[idx];
    const newId = `slide_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const duplicatedSlide: Slide = {
      ...sourceSlide,
      id: newId,
      title: `${sourceSlide.title} (Copy)`,
      bullets: [...sourceSlide.bullets],
      annotations: sourceSlide.annotations
        ? {
            strokes: sourceSlide.annotations.strokes.map((s) => ({
              ...s,
              id: `stroke_${Math.random().toString(36).substring(2, 6)}`,
              points: [...s.points],
            })),
          }
        : { strokes: [] },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const nextSlides = [
      ...currentSlides.slice(0, idx + 1),
      duplicatedSlide,
      ...currentSlides.slice(idx + 1),
    ];
    const newDeck: PresentationDeck = {
      ...deck,
      slides: nextSlides,
      activeSlideId: newId,
    };
    setDeck(newDeck);
    triggerSave(newDeck);
    broadcastSlideChange(idx + 1, duplicatedSlide.title, duplicatedSlide.id);
    showToast(`Duplicated slide "${sourceSlide.title}"`);
  };

  const handleDeleteSlide = (slideId: string) => {
    const currentSlides = deck?.slides || [];
    if (currentSlides.length <= 1) {
      showToast('Cannot delete the only slide in the presentation deck');
      return;
    }

    const idx = currentSlides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;

    const deletedTitle = currentSlides[idx].title;
    const nextSlides = currentSlides.filter((s) => s.id !== slideId);

    // Determine new active slide
    const nextActiveIndex = Math.min(idx, nextSlides.length - 1);
    const nextActiveId = nextSlides[nextActiveIndex].id;

    const newDeck: PresentationDeck = {
      ...deck,
      slides: nextSlides,
      activeSlideId: nextActiveId,
    };
    setDeck(newDeck);
    triggerSave(newDeck);
    broadcastSlideChange(nextActiveIndex, nextSlides[nextActiveIndex].title, nextActiveId);
    showToast(`Deleted slide "${deletedTitle}"`);
  };

  const handleMoveSlide = (slideId: string, direction: 'up' | 'down') => {
    const currentSlides = deck?.slides || [];
    const idx = currentSlides.findIndex((s) => s.id === slideId);
    if (idx === -1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= currentSlides.length) return;

    const nextSlides = [...currentSlides];
    const [moved] = nextSlides.splice(idx, 1);
    nextSlides.splice(targetIdx, 0, moved);

    const newDeck: PresentationDeck = {
      ...deck,
      slides: nextSlides,
    };
    setDeck(newDeck);
    triggerSave(newDeck);
    const newActiveIdx = Math.max(0, nextSlides.findIndex((s) => s.id === deck.activeSlideId));
    broadcastSlideChange(newActiveIdx, nextSlides[newActiveIdx]?.title, nextSlides[newActiveIdx]?.id);
  };

  // Content Editing Handler
  const handleUpdateActiveSlide = (updated: Partial<Slide>) => {
    const nextSlides = deck.slides.map((s) => {
      if (s.id === currentSlide.id) {
        return { ...s, ...updated, updatedAt: Date.now() };
      }
      return s;
    });
    const newDeck: PresentationDeck = { ...deck, slides: nextSlides };
    setDeck(newDeck);
    triggerSave(newDeck);
  };

  // Annotation Handlers
  const handleUpdateAnnotations = (updated: SlideAnnotation) => {
    handleUpdateActiveSlide({ annotations: updated });
  };

  const handleClearAnnotations = () => {
    handleUpdateActiveSlide({ annotations: { strokes: [] } });
    showToast('Cleared annotations on this slide');
  };

  const handleUndoAnnotation = () => {
    const currentStrokes = currentSlide.annotations?.strokes || [];
    if (currentStrokes.length > 0) {
      const nextStrokes = currentStrokes.slice(0, currentStrokes.length - 1);
      handleUpdateAnnotations({ strokes: nextStrokes });
    }
  };

  // Tool Toggles
  const handleToggleLaser = () => {
    const next = activeTool === 'laser' ? 'none' : 'laser';
    setActiveTool(next);
    if (next !== 'laser') {
      setIsPointerOverSlide(false);
      broadcastLaserUpdate(false);
    }
    showToast(next === 'laser' ? 'Laser pointer enabled' : 'Laser pointer disabled');
  };

  const handleTogglePen = () => {
    const next = activeTool === 'pen' ? 'none' : 'pen';
    setActiveTool(next);
    if (next === 'pen') {
      setIsPointerOverSlide(false);
      broadcastLaserUpdate(false);
    }
    showToast(next === 'pen' ? 'Drawing pen enabled' : 'Drawing pen disabled');
  };

  // Pointer Move for Laser Pointer
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTool !== 'laser' || !isTeacher) return;

    const slideEl = slideRef.current;
    if (!slideEl) return;

    const rect = slideEl.getBoundingClientRect();

    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      if (isPointerOverSlide) {
        setIsPointerOverSlide(false);
        broadcastLaserUpdate(false);
      }
      return;
    }

    const normX = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const normY = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    const pos = { x: normX, y: normY };
    setLaserPos(pos);
    setIsPointerOverSlide(true);

    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
    }
    rafIdRef.current = requestAnimationFrame(() => {
      broadcastLaserUpdate(true, pos);
    });
  };

  const handlePointerLeaveSlide = () => {
    if (activeTool === 'laser' && isTeacher) {
      setIsPointerOverSlide(false);
      broadcastLaserUpdate(false);
    }
  };

  // Fullscreen Routine
  const handleToggleFullscreen = async () => {
    const isCurrentlyFs = !!(
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).mozFullScreenElement ||
      (document as any).msFullscreenElement
    );

    if (isCurrentlyFs || isFullscreenFallback || isFullscreen) {
      if (document.fullscreenElement || (document as any).webkitFullscreenElement) {
        try {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if ((document as any).webkitExitFullscreen) {
            await (document as any).webkitExitFullscreen();
          }
        } catch (err) {
          console.error('Error exiting full screen:', err);
        }
      }
      setIsFullscreen(false);
      setIsFullscreenFallback(false);
      showToast('Exited full screen mode');
    } else {
      const el = containerRef.current;
      if (!el) return;

      const requestFs =
        el.requestFullscreen ||
        (el as any).webkitRequestFullscreen ||
        (el as any).mozRequestFullScreen ||
        (el as any).msRequestFullscreen;

      if (requestFs) {
        try {
          await requestFs.call(el);
          showToast('Entered full screen mode');
        } catch (err) {
          console.warn('Native requestFullscreen failed:', err);
          showToast('Browser blocked native full screen. Using expanded workspace view.');
          setIsFullscreenFallback(true);
          setIsFullscreen(true);
        }
      } else {
        showToast('Full screen API unsupported. Using expanded workspace view.');
        setIsFullscreenFallback(true);
        setIsFullscreen(true);
      }
    }
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcuts if Presentation is the active module
      if (activeModule !== 'presentation') return;

      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable ||
        Boolean(target?.closest('.monaco-editor')) ||
        Boolean(activeEl?.closest('.monaco-editor')) ||
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        activeEl instanceof HTMLSelectElement ||
        activeEl?.isContentEditable
      ) {
        return;
      }

      const hasModifier = e.ctrlKey || e.metaKey || e.altKey;
      if (e.key === 'Escape') {
        if (isFullscreen || isFullscreenFallback) {
          if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => { /* browser may already be in windowed mode */ });
          }
          setIsFullscreen(false);
          setIsFullscreenFallback(false);
        }
        if (activeTool !== 'none') {
          setActiveTool('none');
          setIsPointerOverSlide(false);
          broadcastLaserUpdate(false);
        }
      } else if (!hasModifier && (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ')) {
        if (!isTeacher) return;
        e.preventDefault();
        handleNextSlide();
      } else if (!hasModifier && (e.key === 'ArrowLeft' || e.key === 'PageUp')) {
        if (!isTeacher) return;
        e.preventDefault();
        handlePrevSlide();
      } else if (!hasModifier && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (!hasModifier && (e.key === 'l' || e.key === 'L')) {
        if (isTeacher) {
          e.preventDefault();
          handleToggleLaser();
        }
      } else if (!hasModifier && (e.key === 'a' || e.key === 'A')) {
        if (isTeacher) {
          e.preventDefault();
          handleTogglePen();
        }
      } else if (!hasModifier && (e.key === 'p' || e.key === 'P')) {
        if (isTeacher) {
          e.preventDefault();
          setIsDrawerOpen((prev) => !prev);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentSlideIndex,
    isFullscreen,
    isFullscreenFallback,
    isTeacher,
    activeTool,
    deck?.slides?.length ?? 0,
    activeModule,
  ]);

  // Clean up pending timers on unmount without clobbering activeModule navigation
  useEffect(() => {
    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  // Determine active visible laser: teacher's own pointer OR remote teacher pointer on student view
  const activeLaserPoint = isTeacher
    ? isLaserActive && isPointerOverSlide
      ? laserPos
      : null
    : isRemoteLaserActive && remoteLaserSlideIndex === currentSlideIndex && remoteLaserPos
    ? remoteLaserPos
    : null;

  return (
    <div
      ref={containerRef}
      className={`flex-1 flex flex-col h-full bg-[#0B0C0E] relative overflow-hidden select-none ${
        isFullscreen || isFullscreenFallback ? 'fixed inset-0 z-50 w-full h-full' : ''
      }`}
    >
      {/* Top Presentation Toolbar */}
      <div className="h-11 border-b border-[#282A36] bg-[#111216] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-3">
          {/* Thumbnails Sidebar Toggle (Instructor only) */}
          {isTeacher && !isFullscreen && (
            <button
              onClick={() => setShowThumbnails((prev) => !prev)}
              className={`p-1.5 rounded transition-colors ${
                showThumbnails ? 'text-[#06B6D4] bg-[#06B6D4]/10' : 'text-[#71717A] hover:text-white'
              }`}
              title={showThumbnails ? 'Hide slide thumbnails' : 'Show slide thumbnails'}
              aria-label={showThumbnails ? 'Hide slide thumbnails' : 'Show slide thumbnails'}
            >
              <Sliders className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center space-x-1.5 text-xs text-[#A1A1AA]">
            <Layers className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span className="font-semibold text-white">Lecture Presentation Deck</span>
          </div>

          <span className="text-[#282A36]">|</span>

          {/* Slide Indicator */}
          <span className="text-xs text-[#A1A1AA]">
            Slide {currentSlideIndex + 1} of {deck?.slides?.length || 1}
          </span>

          {/* Persistence Save Indicator (Instructor only) */}
          {isTeacher && (
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded-full flex items-center space-x-1 border ${
                saveStatus === 'Saved'
                  ? 'text-[#10B981] bg-[#10B981]/10 border-[#10B981]/25'
                  : saveStatus === 'Saving...'
                  ? 'text-[#FF9100] bg-[#FF9100]/10 border-[#FF9100]/25'
                  : 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/25'
              }`}
            >
              {saveStatus === 'Saved' && <Check className="w-3 h-3 mr-0.5" />}
              <span>{saveStatus}</span>
            </span>
          )}

          {isTeacher ? (
            <span className="hidden sm:inline-flex items-center space-x-1 text-[11px] font-mono text-[#06B6D4] bg-[#06B6D4]/10 border border-[#06B6D4]/20 px-2 py-0.5 rounded-full">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>Broadcasting Live</span>
            </span>
          ) : (
            <span className="hidden sm:inline-flex items-center space-x-1.5 text-[11px] text-amber-300 bg-amber-400/10 border border-amber-400/20 px-2.5 py-0.5 rounded-full">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>Following Instructor</span>
            </span>
          )}
        </div>

        {/* Presenter & Tool Actions */}
        <div className="flex items-center space-x-2">
          {/* Laser Pointer Toggle (Teacher only) */}
          {isTeacher && (
            <button
              onClick={handleToggleLaser}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                isLaserActive
                  ? 'bg-[#EF4444]/20 border border-[#EF4444]/50 text-[#EF4444]'
                  : 'bg-[#15161C] border border-[#282A36] text-[#A1A1AA] hover:text-white'
              }`}
              title={isLaserActive ? 'Disable Laser Pointer' : 'Toggle Laser Pointer'}
              aria-label="Toggle Laser Pointer"
            >
              <Pointer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Laser Pointer</span>
            </button>
          )}

          {/* Drawing Pen Toggle (Teacher only) */}
          {isTeacher && (
            <div className="flex items-center space-x-1">
              <button
                onClick={handleTogglePen}
                className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  activeTool === 'pen'
                    ? 'bg-[#06B6D4]/20 border border-[#06B6D4]/50 text-[#06B6D4]'
                    : 'bg-[#15161C] border border-[#282A36] text-[#A1A1AA] hover:text-white'
                }`}
                title={activeTool === 'pen' ? 'Disable Drawing Pen' : 'Toggle Drawing Pen'}
                aria-label="Toggle Drawing Pen"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Pen</span>
              </button>

              {activeTool === 'pen' && (
                <>
                  {/* Pen Color Selector */}
                  <div className="flex items-center space-x-1 bg-[#15161C] p-1 rounded-lg border border-[#282A36]">
                    {['#06B6D4', '#EAB308', '#EF4444', '#10B981', '#FFFFFF'].map((color) => (
                      <button
                        key={color}
                        onClick={() => setPenColor(color)}
                        className={`w-3.5 h-3.5 rounded-full transition-transform ${
                          penColor === color ? 'scale-125 ring-1 ring-white' : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: color }}
                        title={`Select color ${color}`}
                      />
                    ))}
                  </div>

                  {/* Pen Stroke Width */}
                  <button
                    onClick={() => setPenWidth((w) => (w === 2 ? 4 : w === 4 ? 6 : 2))}
                    className="px-1.5 py-0.5 rounded text-[10px] font-mono text-[#A1A1AA] hover:text-white hover:bg-[#15161C] border border-[#282A36] transition-colors"
                    title={`Stroke width: ${penWidth}px (click to toggle)`}
                    aria-label={`Stroke width: ${penWidth}px`}
                  >
                    {penWidth}px
                  </button>

                  {/* Undo Last Stroke */}
                  <button
                    onClick={handleUndoAnnotation}
                    className="p-1 rounded text-[#71717A] hover:text-white hover:bg-[#15161C] transition-colors"
                    title="Undo last annotation stroke"
                    aria-label="Undo last annotation stroke"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Clear Strokes on Current Slide */}
                  <button
                    onClick={handleClearAnnotations}
                    className="p-1 rounded text-[#71717A] hover:text-[#EF4444] hover:bg-[#15161C] transition-colors"
                    title="Clear annotations on this slide"
                    aria-label="Clear annotations on this slide"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* Presenter Notes & Slide Editor Toggle (Teacher only) */}
          {isTeacher && !isFullscreen && (
            <button
              onClick={() => setIsDrawerOpen((prev) => !prev)}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                isDrawerOpen
                  ? 'bg-[#FF9100]/20 border-[#FF9100]/50 text-[#FF9100]'
                  : 'bg-[#15161C] border-[#282A36] text-[#A1A1AA] hover:text-white'
              }`}
              title={isDrawerOpen ? 'Close Slide Editor & Notes' : 'Edit Slide Content & Notes'}
              aria-label={isDrawerOpen ? 'Close Slide Editor & Notes' : 'Edit Slide Content & Notes'}
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Edit Slide</span>
            </button>
          )}

          {/* Import / Export Modal Trigger */}
          {isTeacher && !isFullscreen && (
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="p-1.5 rounded-lg border border-[#282A36] bg-[#15161C] text-[#A1A1AA] hover:text-white transition-colors"
              title="Import or Export Presentation Deck"
              aria-label="Import or Export Presentation Deck"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Fullscreen Mode Toggle */}
          <button
            onClick={handleToggleFullscreen}
            className={`p-1.5 transition-colors rounded-lg ${
              isFullscreen || isFullscreenFallback
                ? 'bg-[#06B6D4]/20 text-[#06B6D4] border border-[#06B6D4]/40'
                : 'bg-[#15161C] border border-[#282A36] text-[#A1A1AA] hover:text-white'
            }`}
            title={isFullscreen || isFullscreenFallback ? 'Exit Full Screen (Esc)' : 'Enter Full Screen'}
            aria-label={isFullscreen || isFullscreenFallback ? 'Exit Full Screen' : 'Enter Full Screen'}
          >
            {isFullscreen || isFullscreenFallback ? (
              <Minimize className="w-3.5 h-3.5" />
            ) : (
              <Maximize className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Workspace Body: Thumbnails Sidebar + Slide Stage */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Thumbnails Panel (Instructor only) */}
        {isTeacher && showThumbnails && !isFullscreen && (
          <SlideThumbnailList
            slides={deck.slides}
            activeSlideId={deck.activeSlideId}
            onSelectSlide={handleSelectSlide}
            onAddSlide={handleAddSlide}
            onDuplicateSlide={handleDuplicateSlide}
            onDeleteSlide={handleDeleteSlide}
            onMoveSlide={handleMoveSlide}
            disabled={!isTeacher}
          />
        )}

        {/* Slide Stage Presentation Area */}
        <div
          className="flex-1 p-4 sm:p-6 md:p-8 flex items-center justify-center relative overflow-hidden bg-[#07080A]"
          onPointerMove={handlePointerMove}
        >
          {/* Slide Frame with Strict Aspect Ratio */}
          <div
            ref={slideRef}
            onPointerLeave={handlePointerLeaveSlide}
            className={`w-full max-w-4xl aspect-[16/9] rounded-xl border border-[#282A36] bg-[#111216] shadow-2xl p-8 sm:p-10 md:p-12 flex flex-col justify-between relative overflow-hidden transition-all duration-150 ${
              isFullscreen || isFullscreenFallback ? 'max-w-6xl max-h-[85vh]' : ''
            } ${isTeacher && isLaserActive ? 'cursor-none' : activeTool === 'pen' ? 'cursor-crosshair' : 'cursor-default'}`}
          >
            {/* Slide Header */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-[#FF9100] font-medium">
                  {session?.courseCode || deck.courseCode || 'Live Class'}
                </span>
                <span className="text-[11px] font-mono text-[#71717A]">
                  Topic {currentSlideIndex + 1} / {deck?.slides?.length || 1}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-white mt-1.5 tracking-tight">
                {currentSlide?.title || 'Slide Title'}
              </h1>
              <p className="text-xs text-[#A1A1AA] mt-1">{currentSlide?.subtitle || ''}</p>
            </div>

            {/* Slide Body */}
            <div className="my-auto space-y-4 py-2">
              <ul className="space-y-2.5">
                {(currentSlide?.bullets || []).map((b, i) => (
                  <li key={i} className="flex items-start space-x-3 text-xs sm:text-sm text-[#E4E4E7]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#06B6D4] mt-2 flex-shrink-0" />
                    <span className="leading-relaxed">{b}</span>
                  </li>
                ))}
              </ul>

              {currentSlide?.diagramTitle && (
                <div className="p-3 sm:p-3.5 rounded-lg bg-[#15161C] border border-[#282A36] text-xs font-mono text-[#06B6D4] flex items-center justify-between">
                  <span>{currentSlide.diagramTitle}</span>
                  <span className="text-[10px] text-[#71717A] hidden sm:inline">Mathematical Invariant</span>
                </div>
              )}

              {currentSlide?.codeSnippet && (
                <pre className="p-3 rounded-lg bg-[#0B0C0E] border border-[#282A36] text-[11px] sm:text-xs font-mono text-[#10B981] overflow-x-auto">
                  {currentSlide.codeSnippet}
                </pre>
              )}
            </div>

            {/* Slide Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-[#282A36] text-[11px] text-[#71717A]">
              <span>Instructor: {deck.author || 'Instructor'}</span>
              <span>Slide {currentSlideIndex + 1} / {deck?.slides?.length || 1}</span>
            </div>

            {/* Slide Annotation Canvas Overlay */}
            <SlideAnnotationCanvas
              annotations={currentSlide?.annotations}
              onUpdateAnnotations={handleUpdateAnnotations}
              activeTool={activeTool}
              penColor={penColor}
              penWidth={penWidth}
              slideRef={slideRef}
            />

            {/* High-Definition Multi-Layer Glowing Laser Pointer */}
            {activeLaserPoint && (
              <div
                data-testid="presentation-laser-dot"
                className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 z-30"
                style={{ left: `${activeLaserPoint.x}%`, top: `${activeLaserPoint.y}%` }}
              >
                {/* Outer soft glowing halo */}
                <div className="absolute -inset-3 rounded-full bg-[#EF4444]/25 blur-sm" />
                {/* Medium intense glowing ring */}
                <div className="absolute -inset-1 rounded-full bg-[#EF4444]/60 shadow-[0_0_8px_#EF4444]" />
                {/* Core red laser dot */}
                <div className="relative w-3.5 h-3.5 rounded-full bg-[#EF4444] border border-white/60 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
                {isStudent && (
                  <div className="absolute top-4 left-4 whitespace-nowrap px-1.5 py-0.5 rounded bg-[#111216]/95 border border-[#EF4444]/40 text-[9px] font-mono text-[#EF4444] shadow-md pointer-events-none">
                    Teacher Pointer
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slide Content Editor and Presenter Notes Drawer (Teacher only) */}
      {isTeacher && !isFullscreen && (
        <SlideEditorDrawer
          slide={currentSlide}
          slideIndex={currentSlideIndex}
          totalSlides={deck?.slides?.length || 1}
          onUpdateSlide={handleUpdateActiveSlide}
          isOpen={isDrawerOpen}
          onToggleOpen={() => setIsDrawerOpen((prev) => !prev)}
        />
      )}

      {/* Slide Navigation Bottom Strip */}
      <div className="h-12 border-t border-white/[0.08] bg-[#0B0C0E] px-6 flex items-center justify-between shrink-0">
        {isTeacher ? (
          <>
            <div className="flex items-center space-x-2">
              <button
                onClick={handlePrevSlide}
                disabled={currentSlideIndex === 0}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-[#282A36] text-xs font-medium text-white hover:bg-[#1D1F27] disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
                title="Previous Slide (Left Arrow)"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                onClick={handleNextSlide}
                disabled={currentSlideIndex === (deck?.slides?.length ?? 1) - 1}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-[#282A36] text-xs font-medium text-white hover:bg-[#1D1F27] disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
                title="Next Slide (Right Arrow / Space)"
              >
                <span>Next Slide</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Thumbnail Dots */}
            <div className="flex items-center space-x-2">
              {deck.slides.map((s, idx) => (
                <button
                  key={s.id}
                  onClick={() => handleSelectSlide(s.id)}
                  className={`w-2.5 h-2.5 rounded-full transition-all cursor-pointer ${
                    idx === currentSlideIndex
                      ? 'bg-[#06B6D4] scale-125'
                      : 'bg-[#282A36] hover:bg-[#71717A]'
                  }`}
                  title={`Jump to Slide ${idx + 1}: ${s.title}`}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="w-full flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center space-x-2">
              <Radio className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              <span>Slides are synchronized with your instructor</span>
            </span>
            <span className="text-zinc-500 font-mono">
              Slide {currentSlideIndex + 1} / {deck?.slides?.length || 1}
            </span>
          </div>
        )}
      </div>

      {/* Import / Export Modal */}
      <PresentationImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        deck={deck}
        onImportSuccess={(newDeck) => {
          setDeck(newDeck);
          triggerSave(newDeck);
          const idx = Math.max(0, newDeck.slides.findIndex((s) => s.id === newDeck.activeSlideId));
          broadcastSlideChange(idx, newDeck.slides[idx]?.title, newDeck.slides[idx]?.id);
        }}
        onResetToDefault={() => {
          setDeck(DEFAULT_PRESENTATION_DECK);
          triggerSave(DEFAULT_PRESENTATION_DECK);
          broadcastSlideChange(
            0,
            DEFAULT_PRESENTATION_DECK.slides[0]?.title,
            DEFAULT_PRESENTATION_DECK.slides[0]?.id
          );
        }}
        showToast={showToast}
      />
    </div>
  );
};
