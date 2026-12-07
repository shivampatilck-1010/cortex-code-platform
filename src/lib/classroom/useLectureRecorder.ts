/**
 * In-Browser Lecture & Meeting Recording Hook (Zero-Cost Client MediaRecorder)
 *
 * Records live classroom audio, video, and screen sharing directly to the user's
 * computer using hardware-accelerated MediaRecorder API with zero cloud storage fees.
 */

import { useState, useRef, useCallback, useEffect } from 'react';

export interface UseLectureRecorderOptions {
  roomId?: string;
  onRecordingStart?: () => void;
  onRecordingStop?: (blob: Blob) => void;
  onNotification?: (msg: string) => void;
}

export interface LectureRecorderState {
  isRecording: boolean;
  isPaused: boolean;
  durationSec: number;
  formattedDuration: string;
  error: string | null;
  startRecording: (stream?: MediaStream | null) => Promise<boolean>;
  stopRecording: () => void;
  pauseRecording: () => void;
  resumeRecording: () => void;
}

export function useLectureRecorder(options: UseLectureRecorderOptions = {}): LectureRecorderState {
  const { roomId = 'lecture', onRecordingStart, onRecordingStop, onNotification } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const ownsStreamRef = useRef<boolean>(false);

  // Format seconds to HH:MM:SS
  const formatDuration = (totalSeconds: number): string => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (n: number) => n.toString().padStart(2, '0');
    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  };

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (err) {
        console.warn('[LectureRecorder] Error stopping MediaRecorder:', err);
      }
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setIsRecording(false);
    setIsPaused(false);
  }, []);

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.pause();
        setIsPaused(true);
        if (timerIntervalRef.current) {
          clearInterval(timerIntervalRef.current);
          timerIntervalRef.current = null;
        }
      } catch (err) {
        console.warn('[LectureRecorder] Pause error:', err);
      }
    }
  }, []);

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
      try {
        mediaRecorderRef.current.resume();
        setIsPaused(false);
        timerIntervalRef.current = setInterval(() => {
          setDurationSec((prev) => prev + 1);
        }, 1000);
      } catch (err) {
        console.warn('[LectureRecorder] Resume error:', err);
      }
    }
  }, []);

  const startRecording = useCallback(
    async (providedStream?: MediaStream | null): Promise<boolean> => {
      setError(null);
      recordedChunksRef.current = [];

      if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
        const msg = 'MediaRecorder is not supported in this browser.';
        setError(msg);
        onNotification?.(msg);
        return false;
      }

      let captureStream: MediaStream | null = providedStream || null;
      ownsStreamRef.current = !providedStream;

      // If no stream provided, prompt user to pick screen / window with high-definition audio/video
      if (!captureStream) {
        try {
          if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
            captureStream = await navigator.mediaDevices.getDisplayMedia({
              video: {
                width: { ideal: 1920, max: 3840 },
                height: { ideal: 1080, max: 2160 },
                frameRate: { ideal: 30, max: 60 },
              },
              audio: true,
            });
          }
        } catch (e: any) {
          const msg = e?.name === 'NotAllowedError' ? 'Screen capture permission was cancelled.' : 'Failed to capture screen stream.';
          setError(msg);
          onNotification?.(msg);
          return false;
        }
      }

      if (!captureStream || captureStream.getTracks().length === 0) {
        const msg = 'No active audio or video stream available to record.';
        setError(msg);
        onNotification?.(msg);
        return false;
      }

      recordingStreamRef.current = captureStream;

      // Listen for when user stops sharing display via browser native chrome UI
      const videoTrack = captureStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          stopRecording();
        }, { once: true });
      }

      // Determine best supported MIME type with comprehensive Safari/WebKit & Chromium/Firefox compatibility
      const candidateTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4;codecs=avc1',
        'video/mp4',
      ];
      let mimeType = '';
      if (typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function') {
        for (const type of candidateTypes) {
          if (MediaRecorder.isTypeSupported(type)) {
            mimeType = type;
            break;
          }
        }
      }

      try {
        const recorderOptions: MediaRecorderOptions = {
          ...(mimeType ? { mimeType } : {}),
          videoBitsPerSecond: 4_500_000,
          audioBitsPerSecond: 192_000,
        };
        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(captureStream, recorderOptions);
        } catch {
          recorder = mimeType ? new MediaRecorder(captureStream, { mimeType }) : new MediaRecorder(captureStream);
        }
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            recordedChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const recordedChunks = recordedChunksRef.current;
          recordedChunksRef.current = [];
          if (recordedChunks.length > 0) {
            const effectiveMime = recorder.mimeType || mimeType || 'video/webm';
            const finalBlob = new Blob(recordedChunks, { type: effectiveMime });
            onRecordingStop?.(finalBlob);

            // Automatically trigger local file download
            const url = URL.createObjectURL(finalBlob);
            const a = document.createElement('a');
            const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
            const safeRoom = (roomId || 'lecture').replace(/[^a-zA-Z0-9_-]/g, '_');
            const isMp4 = effectiveMime.toLowerCase().includes('mp4');
            const ext = isMp4 ? 'mp4' : 'webm';
            a.href = url;
            a.download = `cortex_lecture_${safeRoom}_${dateStr}.${ext}`;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              if (a.parentNode) a.parentNode.removeChild(a);
              URL.revokeObjectURL(url);
            }, 1000);

            onNotification?.(`Lecture recording saved (${(finalBlob.size / (1024 * 1024)).toFixed(1)} MB)`);
          }

          // Clean up only streams owned by the recorder so caller-provided live tracks stay intact
          if (recordingStreamRef.current) {
            if (ownsStreamRef.current) {
              recordingStreamRef.current.getTracks().forEach((t) => {
                if (t.readyState === 'live') {
                  t.stop();
                }
              });
            }
            recordingStreamRef.current = null;
            ownsStreamRef.current = false;
          }
        };

        recorder.start(1000); // 1-second chunks
        setIsRecording(true);
        setIsPaused(false);
        setDurationSec(0);

        timerIntervalRef.current = setInterval(() => {
          setDurationSec((prev) => prev + 1);
        }, 1000);

        onRecordingStart?.();
        onNotification?.('Lecture recording started');
        return true;
      } catch (err: any) {
        if (!providedStream && recordingStreamRef.current) {
          recordingStreamRef.current.getTracks().forEach((t) => {
            try { t.stop(); } catch {}
          });
          recordingStreamRef.current = null;
        }
        const msg = `Recording Initialization Error: ${err?.message || 'Failed to start MediaRecorder'}`;
        setError(msg);
        onNotification?.(msg);
        return false;
      }
    },
    [roomId, onRecordingStart, onRecordingStop, onNotification, stopRecording]
  );

  useEffect(() => {
    if (!isRecording || typeof window === 'undefined') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch (_) {}
      }
      if (recordingStreamRef.current) {
        if (ownsStreamRef.current) {
          recordingStreamRef.current.getTracks().forEach((t) => t.stop());
        }
        recordingStreamRef.current = null;
        ownsStreamRef.current = false;
      }
    };
  }, []);

  return {
    isRecording,
    isPaused,
    durationSec,
    formattedDuration: formatDuration(durationSec),
    error,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
  };
}
