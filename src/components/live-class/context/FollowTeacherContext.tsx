import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { ClassroomModule, UserRole } from '@/types/classroom';
import { TeacherActivityContext, FollowMode } from '@/types/realtime';
import { useClassroom } from './ClassroomContext';

interface FollowTeacherContextValue {
  followMode: FollowMode;
  teacherActivity: TeacherActivityContext;
  hasUnfollowedChanges: boolean;
  setFollowMode: (mode: FollowMode) => void;
  returnToTeacher: () => void;
  broadcastTeacherActivity: (activity: Partial<TeacherActivityContext>) => void;
  notifyStudentNavigation: (targetModule: ClassroomModule, subLocation?: string) => void;
}

const defaultTeacherActivity: TeacherActivityContext = {
  module: 'meeting',
  subLocation: 'Stage & Video',
  title: 'Live Classroom Stage',
  timestamp: Date.now(),
};

const FollowTeacherContext = createContext<FollowTeacherContextValue | null>(null);

export const FollowTeacherProvider: React.FC<{
  children: React.ReactNode;
  userRole: UserRole;
  activeModule: ClassroomModule;
  onModuleChange: (module: ClassroomModule) => void;
}> = ({ children, userRole, activeModule, onModuleChange }) => {
  const { signalingClient, lastNetworkEvent } = useClassroom();
  const [followMode, setFollowModeState] = useState<FollowMode>(() => {
    if (userRole === 'student') return 'following';
    if (typeof window !== 'undefined' && window.location) {
      const mode = new URLSearchParams(window.location.search).get('mode');
      if (mode === 'independent') return 'independent';
    }
    return 'following';
  });
  const [teacherActivity, setTeacherActivity] = useState<TeacherActivityContext>(defaultTeacherActivity);
  const teacherActivityRef = useRef<TeacherActivityContext>(teacherActivity);
  teacherActivityRef.current = teacherActivity;
  const [hasUnfollowedChanges, setHasUnfollowedChanges] = useState(false);

  // Listen to real-time teacher surface broadcasts over WebSocket & BroadcastChannel
  useEffect(() => {
    if (!lastNetworkEvent) return;
    if (lastNetworkEvent.eventName === 'TEACHER_SURFACE_BROADCAST' && lastNetworkEvent.payload?.module) {
      const nextMod = lastNetworkEvent.payload.module as ClassroomModule;
      setTeacherActivity((prev) => ({
        ...prev,
        ...lastNetworkEvent.payload,
        module: nextMod,
        timestamp: lastNetworkEvent.timestamp || Date.now(),
      }));
    }
  }, [lastNetworkEvent]);

  useEffect(() => {
    if (!signalingClient) return;
    const unsub = signalingClient.onMessage((envelope) => {
      if (envelope.type === 'SESSION_HYDRATION_SNAPSHOT') {
        const mod = (envelope.payload as any)?.activeTeacherModule;
        if (mod && typeof mod === 'string') {
          setTeacherActivity((prev) => ({
            ...prev,
            module: mod as ClassroomModule,
            timestamp: Date.now(),
          }));
        }
      }
    });
    return () => unsub();
  }, [signalingClient]);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('cortex_classroom_control');
      const prevOnMessage = channel.onmessage;
      channel.onmessage = (ev: MessageEvent<any>) => {
        prevOnMessage?.call(channel, ev);
        if (ev.data?.type === 'TEACHER_SURFACE_BROADCAST' && ev.data?.payload?.module) {
          setTeacherActivity((prev) => ({
            ...prev,
            ...ev.data.payload,
            timestamp: Date.now(),
          }));
        }
      };
    } catch {}
    return () => {
      try { channel?.close(); } catch {}
    };
  }, []);

  // When teacher navigates or changes activity, broadcast new context across WebSocket + BroadcastChannel
  const broadcastTeacherActivity = useCallback(
    (activity: Partial<TeacherActivityContext>) => {
      const prev = teacherActivityRef.current;
      const updated: TeacherActivityContext = {
        ...prev,
        ...activity,
        timestamp: Date.now(),
      };
      teacherActivityRef.current = updated;
      setTeacherActivity(updated);
      try {
        signalingClient?.emitClassroomEvent('TEACHER_SURFACE_BROADCAST', updated, true);
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'TEACHER_SURFACE_BROADCAST', payload: updated });
        ch.close();
      } catch {}
    },
    [signalingClient]
  );

  // Students strictly follow instructor navigation at all times
  const notifyStudentNavigation = useCallback(
    (_targetModule: ClassroomModule, _subLocation?: string) => {
      if (userRole === 'student') {
        setFollowModeState('following');
        setHasUnfollowedChanges(false);
        onModuleChange(teacherActivity.module);
      }
    },
    [userRole, teacherActivity.module, onModuleChange]
  );

  const setFollowMode = useCallback(
    (mode: FollowMode) => {
      if (userRole === 'student') {
        setFollowModeState('following');
        setHasUnfollowedChanges(false);
        onModuleChange(teacherActivity.module);
        return;
      }
      setFollowModeState(mode);
      if (mode === 'following') {
        setHasUnfollowedChanges(false);
        onModuleChange(teacherActivity.module);
      }
    },
    [userRole, teacherActivity.module, onModuleChange]
  );

  const returnToTeacher = useCallback(() => {
    setFollowModeState('following');
    setHasUnfollowedChanges(false);
    onModuleChange(teacherActivity.module);
  }, [teacherActivity.module, onModuleChange]);

  // Keep student synchronized strictly to instructor's active surface
  useEffect(() => {
    if (userRole === 'student') {
      if (followMode !== 'following') {
        setFollowModeState('following');
      }
      if (hasUnfollowedChanges) {
        setHasUnfollowedChanges(false);
      }
      if (activeModule !== teacherActivity.module) {
        onModuleChange(teacherActivity.module);
      }
    }
  }, [userRole, followMode, hasUnfollowedChanges, teacherActivity.module, activeModule, onModuleChange]);

  return (
    <FollowTeacherContext.Provider
      value={{
        followMode,
        teacherActivity,
        hasUnfollowedChanges,
        setFollowMode,
        returnToTeacher,
        broadcastTeacherActivity,
        notifyStudentNavigation,
      }}
    >
      {children}
    </FollowTeacherContext.Provider>
  );
};

export const useFollowTeacher = () => {
  const context = useContext(FollowTeacherContext);
  if (!context) {
    throw new Error('useFollowTeacher must be used within FollowTeacherProvider');
  }
  return context;
};
