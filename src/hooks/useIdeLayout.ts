'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { EditorLayoutMode, BottomPanelTab } from '@/types/ide';
import {
  getCachedPrivateDataSnapshot,
  loadUserSessionAndPrivateData,
  patchUserPrivateData,
} from '@/lib/auth/user-private-store';

export type SidebarTab = 'files' | 'search' | 'benchmark' | 'practice' | 'learn';

export interface UseIdeLayoutReturn {
  sidebarWidth: number;
  setSidebarWidth: React.Dispatch<React.SetStateAction<number>>;
  dockHeight: number;
  setDockHeight: React.Dispatch<React.SetStateAction<number>>;
  isExplorerCollapsed: boolean;
  setIsExplorerCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  isSidebarOpen: boolean;
  setIsSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activeSidebarTab: SidebarTab;
  setActiveSidebarTab: React.Dispatch<React.SetStateAction<SidebarTab>>;
  isBottomCollapsed: boolean;
  setIsBottomCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  editorLayoutMode: EditorLayoutMode;
  setEditorLayoutMode: React.Dispatch<React.SetStateAction<EditorLayoutMode>>;
  activeBottomTab: BottomPanelTab;
  setActiveBottomTab: React.Dispatch<React.SetStateAction<BottomPanelTab>>;
  isFullscreen: boolean;
  setIsFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  fileExplorerRef: React.RefObject<HTMLDivElement | null>;
  isResizingSidebar: boolean;
  isResizingDock: boolean;
  startResizingSidebar: (e: React.MouseEvent) => void;
  startResizingDock: (e: React.MouseEvent) => void;
  toggleFileExplorer: () => void;
  toggleSidebarTab: (tab: SidebarTab) => void;
}

export function useIdeLayout(): UseIdeLayoutReturn {
  const [sidebarWidth, setSidebarWidth] = useState<number>(250);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [activeSidebarTab, setActiveSidebarTab] = useState<SidebarTab>('files');
  const [dockHeight, setDockHeight] = useState<number>(240);
  const [isBottomCollapsed, setIsBottomCollapsed] = useState<boolean>(false);
  const [editorLayoutMode, setEditorLayoutMode] = useState<EditorLayoutMode>('code');
  const [activeBottomTab, setActiveBottomTab] = useState<BottomPanelTab>('output');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const [isResizingDock, setIsResizingDock] = useState(false);
  const fileExplorerRef = useRef<HTMLDivElement>(null);
  const hasHydratedRef = useRef<boolean>(false);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const lastPersistedPrefsRef = useRef<{
    sidebarWidth?: number;
    dockHeight?: number;
    sidebarOpen?: boolean;
    sidebarTab?: SidebarTab;
  }>({});
  const hasDeepLinkRef = useRef<boolean>(false);

  // Derived legacy boolean for backward compatibility
  const isExplorerCollapsed = !isSidebarOpen;
  const setIsExplorerCollapsed = useCallback<React.Dispatch<React.SetStateAction<boolean>>>(
    (valOrFn) => {
      setIsSidebarOpen((prev) => {
        const nextCollapsed = typeof valOrFn === 'function' ? valOrFn(!prev) : valOrFn;
        return !nextCollapsed;
      });
    },
    []
  );

  const toggleSidebarTab = useCallback((tab: SidebarTab) => {
    hasDeepLinkRef.current = false;
    if (tab === 'practice' || tab === 'benchmark') {
      setActiveSidebarTab(tab);
      setIsSidebarOpen(true);
      return;
    }
    if (isSidebarOpen && activeSidebarTab === tab) {
      setIsSidebarOpen(false);
    } else {
      setActiveSidebarTab(tab);
      setIsSidebarOpen(true);
    }
  }, [isSidebarOpen, activeSidebarTab]);

  const toggleFileExplorer = useCallback(() => {
    toggleSidebarTab('files');
  }, [toggleSidebarTab]);

  // Keep a ref to toggleSidebarTab for event handlers to avoid stale closures
  const toggleSidebarTabRef = useRef(toggleSidebarTab);
  useEffect(() => {
    toggleSidebarTabRef.current = toggleSidebarTab;
  }, [toggleSidebarTab]);

  // Cloud persistence for signed-in users, falling back to localStorage for guests
  useEffect(() => {
    let active = true;
    const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const hasDeepLink = Boolean(
      sp &&
        (sp.has('lesson') ||
          sp.has('course') ||
          sp.has('challenge') ||
          sp.has('tab') ||
          sp.has('benchRoom'))
    );
    hasDeepLinkRef.current = hasDeepLink;

    loadUserSessionAndPrivateData()
      .then((snapshot) => {
        if (!active) return;
        if (snapshot.authenticated && snapshot.data?.preferences) {
          const prefs = snapshot.data.preferences;
          if (typeof prefs.sidebarWidth === 'number' && prefs.sidebarWidth >= 160 && prefs.sidebarWidth <= 600) {
            setSidebarWidth(prefs.sidebarWidth);
            lastPersistedPrefsRef.current.sidebarWidth = prefs.sidebarWidth;
          }
          if (typeof prefs.dockHeight === 'number' && prefs.dockHeight >= 120 && prefs.dockHeight <= 800) {
            setDockHeight(prefs.dockHeight);
            lastPersistedPrefsRef.current.dockHeight = prefs.dockHeight;
          }
          if (!hasDeepLink) {
            if (prefs.sidebarTab && ['files', 'search', 'benchmark', 'practice'].includes(prefs.sidebarTab)) {
              setActiveSidebarTab(prefs.sidebarTab as SidebarTab);
              lastPersistedPrefsRef.current.sidebarTab = prefs.sidebarTab as SidebarTab;
            }
            if (typeof prefs.sidebarOpen === 'boolean') {
              setIsSidebarOpen(prefs.sidebarOpen);
              lastPersistedPrefsRef.current.sidebarOpen = prefs.sidebarOpen;
            }
          }
          setIsHydrated(true);
          return;
        }
        try {
          const savedWidth = localStorage.getItem('cortex_file_explorer_width');
          if (savedWidth) {
            const val = parseInt(savedWidth, 10);
            if (!isNaN(val) && val >= 160 && val <= 600) {
              setSidebarWidth(val);
              lastPersistedPrefsRef.current.sidebarWidth = val;
            }
          }

          const savedDock = localStorage.getItem('cortex_dock_height');
          if (savedDock) {
            const val = parseInt(savedDock, 10);
            if (!isNaN(val) && val >= 120 && val <= 800) {
              setDockHeight(val);
              lastPersistedPrefsRef.current.dockHeight = val;
            }
          }

          if (!hasDeepLink) {
            const savedTab = localStorage.getItem('cortex_active_sidebar_tab') as SidebarTab;
            if (savedTab && ['files', 'search', 'benchmark', 'practice'].includes(savedTab)) {
              setActiveSidebarTab(savedTab);
              lastPersistedPrefsRef.current.sidebarTab = savedTab;
            } else if (savedTab === 'learn') {
              setActiveSidebarTab('files');
              lastPersistedPrefsRef.current.sidebarTab = 'files';
              localStorage.setItem('cortex_active_sidebar_tab', 'files');
            }

            const savedSidebarOpen = localStorage.getItem('cortex_sidebar_open');
            const savedCollapsed = localStorage.getItem('cortex_file_explorer_collapsed');
            if (savedSidebarOpen !== null) {
              const openVal = savedSidebarOpen === 'true';
              setIsSidebarOpen(openVal);
              lastPersistedPrefsRef.current.sidebarOpen = openVal;
            } else if (savedCollapsed !== null) {
              const openVal = savedCollapsed !== 'true';
              setIsSidebarOpen(openVal);
              lastPersistedPrefsRef.current.sidebarOpen = openVal;
            }
          }
        } catch {}
        setIsHydrated(true);
      })
      .catch(() => {
        if (active) {
          setIsHydrated(true);
        }
      });

    const handleToggleFileExplorer = () => {
      toggleSidebarTabRef.current('files');
    };

    const handleSidebarTabToggle = (e: Event) => {
      const customEvent = e as CustomEvent<{ tab: SidebarTab }>;
      const targetTab = customEvent.detail?.tab;
      if (targetTab) {
        toggleSidebarTabRef.current(targetTab);
      }
    };

    window.addEventListener('cortex:toggle-file-explorer', handleToggleFileExplorer);
    window.addEventListener('cortex:sidebar-tab-toggle', handleSidebarTabToggle);
    return () => {
      active = false;
      window.removeEventListener('cortex:toggle-file-explorer', handleToggleFileExplorer);
      window.removeEventListener('cortex:sidebar-tab-toggle', handleSidebarTabToggle);
    };
  }, []);

  // Broadcast state changes for GlobalSidebar synchronization
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('cortex:sidebar-state', {
        detail: { 
          activeTab: activeSidebarTab, 
          isOpen: isSidebarOpen 
        },
      })
    );
    window.dispatchEvent(
      new CustomEvent('cortex:file-explorer-state', {
        detail: { isCollapsed: !isSidebarOpen },
      })
    );
  }, [isSidebarOpen, activeSidebarTab]);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (lastPersistedPrefsRef.current.sidebarWidth === sidebarWidth) return;
    lastPersistedPrefsRef.current.sidebarWidth = sidebarWidth;
    if (getCachedPrivateDataSnapshot()?.authenticated) {
      void patchUserPrivateData({ preferences: { sidebarWidth } });
      return;
    }
    try {
      localStorage.setItem('cortex_file_explorer_width', String(sidebarWidth));
    } catch {}
  }, [sidebarWidth]);

  useEffect(() => {
    if (!hasHydratedRef.current) return;
    if (lastPersistedPrefsRef.current.dockHeight === dockHeight) return;
    lastPersistedPrefsRef.current.dockHeight = dockHeight;
    if (getCachedPrivateDataSnapshot()?.authenticated) {
      void patchUserPrivateData({ preferences: { dockHeight } });
      return;
    }
    try {
      localStorage.setItem('cortex_dock_height', String(dockHeight));
    } catch {}
  }, [dockHeight]);

  useEffect(() => {
    if (!hasHydratedRef.current || hasDeepLinkRef.current) return;
    if (
      lastPersistedPrefsRef.current.sidebarOpen === isSidebarOpen &&
      lastPersistedPrefsRef.current.sidebarTab === activeSidebarTab
    ) {
      return;
    }
    lastPersistedPrefsRef.current.sidebarOpen = isSidebarOpen;
    lastPersistedPrefsRef.current.sidebarTab = activeSidebarTab;
    if (getCachedPrivateDataSnapshot()?.authenticated) {
      void patchUserPrivateData({ preferences: { sidebarOpen: isSidebarOpen, sidebarTab: activeSidebarTab } });
      return;
    }
    try {
      localStorage.setItem('cortex_sidebar_open', String(isSidebarOpen));
      localStorage.setItem('cortex_file_explorer_collapsed', String(!isSidebarOpen));
      localStorage.setItem('cortex_active_sidebar_tab', activeSidebarTab);
    } catch {}
  }, [isSidebarOpen, activeSidebarTab]);

  useEffect(() => {
    if (isHydrated) {
      hasHydratedRef.current = true;
    }
  }, [isHydrated]);

  const startResizingSidebar = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingSidebar(true);
  }, []);

  const startResizingDock = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingDock(true);
  }, []);

  // Window resize mousemove listener
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizingSidebar) {
        const containerLeft = fileExplorerRef.current?.getBoundingClientRect().left ?? 44;
        const desiredWidth = e.clientX - containerLeft;
        const maxWidth = typeof window !== 'undefined' ? Math.min(440, Math.floor(window.innerWidth * 0.45)) : 440;
        const newWidth = Math.min(Math.max(desiredWidth, 200), maxWidth);
        setSidebarWidth(newWidth);
      } else if (isResizingDock) {
        const newHeight = window.innerHeight - e.clientY - 24;
        const maxHeight = Math.floor(window.innerHeight * 0.72);
        setDockHeight(Math.min(Math.max(newHeight, 120), maxHeight));
      }
    };

    const handleMouseUp = () => {
      setIsResizingSidebar(false);
      setIsResizingDock(false);
    };

    if (isResizingSidebar || isResizingDock) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = 'none';
      document.body.style.cursor = isResizingSidebar ? 'col-resize' : 'row-resize';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [isResizingSidebar, isResizingDock]);

  return {
    sidebarWidth,
    setSidebarWidth,
    dockHeight,
    setDockHeight,
    isExplorerCollapsed,
    setIsExplorerCollapsed,
    isSidebarOpen,
    setIsSidebarOpen,
    activeSidebarTab,
    setActiveSidebarTab,
    isBottomCollapsed,
    setIsBottomCollapsed,
    editorLayoutMode,
    setEditorLayoutMode,
    activeBottomTab,
    setActiveBottomTab,
    isFullscreen,
    setIsFullscreen,
    fileExplorerRef,
    isResizingSidebar,
    isResizingDock,
    startResizingSidebar,
    startResizingDock,
    toggleFileExplorer,
    toggleSidebarTab,
  };
}
