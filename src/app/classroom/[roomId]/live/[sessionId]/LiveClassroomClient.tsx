'use client';

import React, { useCallback, useRef } from 'react';
import { Manrope } from 'next/font/google';
import { useFocusTrap } from '@/lib/classroom/useFocusTrap';
import { ClassroomProvider, useClassroom } from '@/components/live-class/context/ClassroomContext';
import { FollowTeacherProvider } from '@/components/live-class/context/FollowTeacherContext';
import { ClassroomHeader } from '@/components/live-class/classroom/ClassroomHeader';
import { FollowTeacherBanner } from '@/components/live-class/classroom/FollowTeacherBanner';
import { PreJoinLobby } from '@/components/live-class/classroom/PreJoinLobby';
import { RemoteAudioSink } from '@/components/live-class/classroom/RemoteAudioSink';
import { FloatingVideoStagePip } from '@/components/live-class/classroom/FloatingVideoStagePip';
import { MeetingBottomBar } from '@/components/live-class/classroom/MeetingBottomBar';
import { DeviceSettingsModal } from '@/components/live-class/classroom/DeviceSettingsModal';
import { ChatSidebar } from '@/components/live-class/sidebars/ChatSidebar';
import { ParticipantsSidebar } from '@/components/live-class/sidebars/ParticipantsSidebar';
import { WhiteboardModule } from '@/components/live-class/modules/whiteboard/WhiteboardModule';
import { CodeStudioModule } from '@/components/live-class/modules/codestudio/CodeStudioModule';
import { MeetingStageModule } from '@/components/live-class/modules/meeting/MeetingStageModule';
import { PresentationModule } from '@/components/live-class/modules/presentation/PresentationModule';
import { AssignmentsModule } from '@/components/live-class/modules/assignments/AssignmentsModule';
import { ResourcesModule } from '@/components/live-class/modules/resources/ResourcesModule';
import { LiveModuleErrorBoundary } from '@/components/live-class/classroom/LiveModuleErrorBoundary';
import { useRouter } from 'next/navigation';
import { ShieldAlert, LogIn, ArrowLeft, Loader2, VideoOff, Mic, Video, PhoneOff } from 'lucide-react';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['500', '600'],
});

interface LiveClassroomClientProps {
  roomId: string;
  sessionId: string;
}

const ClassroomShell: React.FC<{ roomId: string; sessionId: string }> = ({ roomId, sessionId }) => {
  const router = useRouter();
  const consentModalRef = useRef<HTMLDivElement | null>(null);
  const {
    authStatus,
    authErrorMessage,
    userRole,
    activeModule,
    setActiveModule,
    toastMessage,
    pendingMediaRequest,
    respondToMediaRequest,
    hasJoinedCall,
    sessionEndedByHost,
    blockedByHost,
  } = useClassroom();

  const handleDeclineMediaRequest = useCallback(() => {
    if (pendingMediaRequest) {
      respondToMediaRequest(pendingMediaRequest.type, false);
    }
  }, [pendingMediaRequest, respondToMediaRequest]);

  useFocusTrap(consentModalRef, Boolean(pendingMediaRequest), handleDeclineMediaRequest);

  if (authStatus === 'loading') {
    return (
      <div className={`${manrope.className} h-screen w-screen flex flex-col items-center justify-center bg-[#070708] text-white`}>
        <div className="flex flex-col items-center space-y-4 max-w-sm text-center px-6">
          <div className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-amber-400">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold tracking-tight text-zinc-100">Connecting to Live Class</h2>
            <p className="text-xs text-zinc-500">Verifying room session and preparing audio/video devices...</p>
          </div>
        </div>
      </div>
    );
  }

  if (authStatus === 'unauthorized') {
    return (
      <div className={`${manrope.className} h-screen w-screen flex flex-col items-center justify-center bg-[#070708] text-white p-4`}>
        <div className="bg-[#111216] border border-white/[0.08] rounded-2xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-amber-400/15 border border-amber-400/25 text-amber-400 flex items-center justify-center mx-auto">
            <LogIn className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">Sign in to join</h2>
            <p className="text-xs text-zinc-400">
              {authErrorMessage || 'Sign in to an enrolled Cortex account to access this live classroom.'}
            </p>
          </div>
          <div className="flex flex-col space-y-2.5 pt-2">
            <button
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.reload();
                }
              }}
              className="w-full py-2.5 px-4 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs transition cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              onClick={() =>
                router.push(
                  `/login?redirect=${encodeURIComponent(
                    roomId && sessionId
                      ? `/classroom/${encodeURIComponent(roomId)}/live/${encodeURIComponent(sessionId)}`
                      : '/classroom'
                  )}`
                )
              }
              className="w-full py-2.5 px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white font-medium text-xs transition cursor-pointer"
            >
              Log In to Cortex
            </button>
            <button
              onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')}
              className="w-full py-2 px-4 rounded-full text-zinc-400 hover:text-white text-xs transition cursor-pointer"
            >
              Back to Classroom
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (authStatus === 'forbidden') {
    return (
      <div className={`${manrope.className} h-screen w-screen flex flex-col items-center justify-center bg-[#070708] text-white p-4`}>
        <div className="bg-[#111216] border border-red-500/25 rounded-2xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/25 text-red-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">Access Denied</h2>
            <p className="text-xs text-zinc-400">{authErrorMessage || 'You do not have permission to join this live classroom.'}</p>
          </div>
          <div className="pt-2">
            <button
              onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')}
              className="inline-flex items-center space-x-2 py-2.5 px-5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white font-medium text-xs transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Classroom</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (authStatus === 'not_found') {
    return (
      <div className={`${manrope.className} h-screen w-screen flex flex-col items-center justify-center bg-[#070708] text-white p-4`}>
        <div className="bg-[#111216] border border-white/[0.08] rounded-2xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-white/[0.06] border border-white/[0.1] text-zinc-400 flex items-center justify-center mx-auto">
            <VideoOff className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">Classroom Not Found</h2>
            <p className="text-xs text-zinc-400">The requested classroom session does not exist or has already concluded.</p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => router.push('/classroom')}
              className="inline-flex items-center space-x-2 py-2.5 px-5 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Classrooms</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (authStatus === 'error') {
    return (
      <div className={`${manrope.className} h-screen w-screen flex flex-col items-center justify-center bg-[#070708] text-white p-4`}>
        <div className="bg-[#111216] border border-red-500/25 rounded-2xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/25 text-red-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">Unable to load live session</h2>
            <p className="text-xs text-zinc-400">
              {authErrorMessage || 'A network or server error occurred while connecting to this classroom.'}
            </p>
          </div>
          <div className="flex flex-col space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.location.reload();
              }}
              className="w-full py-2.5 px-4 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs transition cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')}
              className="w-full py-2 px-4 rounded-full text-zinc-400 hover:text-white text-xs transition cursor-pointer"
            >
              Return to Classroom
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (blockedByHost) {
    return (
      <div className={`${manrope.className} h-screen w-screen flex flex-col items-center justify-center bg-[#070708] text-white p-4`}>
        <div className="bg-[#111216] border border-red-500/25 rounded-2xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/25 text-red-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">Removed from live class</h2>
            <p className="text-xs text-zinc-400">
              You were removed and blocked from rejoining this live session by the instructor.
            </p>
          </div>
          <div className="pt-2">
            <button
              onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')}
              className="inline-flex items-center space-x-2 py-2.5 px-6 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Classroom</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (sessionEndedByHost) {
    return (
      <div className={`${manrope.className} h-screen w-screen flex flex-col items-center justify-center bg-[#070708] text-white p-4`}>
        <div className="bg-[#111216] border border-white/[0.08] rounded-2xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/25 text-red-400 flex items-center justify-center mx-auto">
            <PhoneOff className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">Live class has ended</h2>
            <p className="text-xs text-zinc-400">The instructor ended the live session for everyone.</p>
          </div>
          <div className="pt-2">
            <button
              onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')}
              className="inline-flex items-center space-x-2 py-2.5 px-6 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-semibold text-xs transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Classroom</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!hasJoinedCall) {
    return (
      <div className={manrope.className}>
        <PreJoinLobby roomId={roomId} />
        <LiveModuleErrorBoundary moduleName="Device Settings">
          <DeviceSettingsModal />
        </LiveModuleErrorBoundary>
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#18191E] border border-white/[0.12] text-zinc-100 px-4 py-2 rounded-full text-xs shadow-2xl flex items-center space-x-2"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <FollowTeacherProvider
      userRole={userRole}
      activeModule={activeModule}
      onModuleChange={setActiveModule}
    >
      <div className={`${manrope.className} cortex-classroom-immersive-container flex flex-col h-screen w-screen overflow-hidden bg-[#070708] text-zinc-100 antialiased`}>
        {/* Persistent Hidden Remote Audio Playback */}
        <RemoteAudioSink />

        {/* Single Unified Studio + Meet Top Bar */}
        <LiveModuleErrorBoundary moduleName="Header Navigation">
          <ClassroomHeader />
        </LiveModuleErrorBoundary>
        <FollowTeacherBanner />

        {/* Primary Canvas Stage and Sidebars */}
        <main className="flex-1 flex overflow-hidden relative min-h-0" role="main">
          <div className="flex-1 flex flex-col h-full overflow-hidden relative min-w-0">
            <div className={`flex-1 flex-col h-full overflow-hidden ${activeModule === 'meeting' ? 'flex' : 'hidden'}`}>
              <LiveModuleErrorBoundary moduleName="Meeting Stage">
                <MeetingStageModule />
              </LiveModuleErrorBoundary>
            </div>
            <div className={`flex-1 flex-col h-full overflow-hidden ${activeModule === 'code' ? 'flex' : 'hidden'}`}>
              <LiveModuleErrorBoundary moduleName="Code Studio">
                <CodeStudioModule />
              </LiveModuleErrorBoundary>
            </div>
            <div className={`flex-1 flex-col h-full overflow-hidden ${activeModule === 'whiteboard' ? 'flex' : 'hidden'}`}>
              <LiveModuleErrorBoundary moduleName="Whiteboard">
                <WhiteboardModule />
              </LiveModuleErrorBoundary>
            </div>
            <div className={`flex-1 flex-col h-full overflow-hidden ${activeModule === 'presentation' ? 'flex' : 'hidden'}`}>
              <LiveModuleErrorBoundary moduleName="Presentation">
                <PresentationModule />
              </LiveModuleErrorBoundary>
            </div>
            <div className={`flex-1 flex-col h-full overflow-hidden ${activeModule === 'assignments' ? 'flex' : 'hidden'}`}>
              <LiveModuleErrorBoundary moduleName="Assignments">
                <AssignmentsModule />
              </LiveModuleErrorBoundary>
            </div>
            <div className={`flex-1 flex-col h-full overflow-hidden ${activeModule === 'resources' ? 'flex' : 'hidden'}`}>
              <LiveModuleErrorBoundary moduleName="Resources">
                <ResourcesModule />
              </LiveModuleErrorBoundary>
            </div>
          </div>

          {/* Picture-in-Picture Speaker Tile when on Code/Whiteboard/Slides */}
          <FloatingVideoStagePip />

          {/* Google Meet Slide-Over Drawers */}
          <LiveModuleErrorBoundary moduleName="Chat Sidebar">
            <ChatSidebar />
          </LiveModuleErrorBoundary>
          <LiveModuleErrorBoundary moduleName="Participants Roster">
            <ParticipantsSidebar />
          </LiveModuleErrorBoundary>
        </main>

        {/* Google Meet Bottom Control Dock */}
        <LiveModuleErrorBoundary moduleName="Bottom Meeting Controls">
          <MeetingBottomBar />
        </LiveModuleErrorBoundary>

        {/* Audio & Video Settings Modal */}
        <LiveModuleErrorBoundary moduleName="Device Settings">
          <DeviceSettingsModal />
        </LiveModuleErrorBoundary>

        {/* Student AV Consent Dialog */}
        {pendingMediaRequest && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) handleDeclineMediaRequest();
            }}
            className="cortex-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          >
            <div
              ref={consentModalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="av-consent-title"
              tabIndex={-1}
              className="cortex-modal-surface bg-[#111216] border border-white/[0.1] rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl focus:outline-none"
            >
              <div className="w-10 h-10 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-400 flex items-center justify-center">
                {pendingMediaRequest.type === 'unmute' ? <Mic className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              </div>
              <div>
                <h3 id="av-consent-title" className="text-sm font-semibold text-white">
                  {pendingMediaRequest.type === 'unmute' ? 'Instructor asked you to unmute' : 'Instructor asked for camera'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  Allow turning on your {pendingMediaRequest.type === 'unmute' ? 'microphone' : 'camera'} for everyone in this live class?
                </p>
              </div>
              <div className="flex items-center space-x-2 pt-2">
                <button
                  type="button"
                  onClick={handleDeclineMediaRequest}
                  className="flex-1 py-2 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white text-xs font-medium transition cursor-pointer"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => respondToMediaRequest(pendingMediaRequest.type, true)}
                  className="flex-1 py-2 px-3 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold transition cursor-pointer"
                >
                  Allow & Turn On
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification Pill */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#18191E]/95 backdrop-blur-md border border-white/[0.12] text-zinc-100 px-4 py-2 rounded-full text-xs shadow-2xl flex items-center space-x-2"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span className="font-medium">{toastMessage}</span>
          </div>
        )}
      </div>
    </FollowTeacherProvider>
  );
};

export default function LiveClassroomClient({ roomId, sessionId }: LiveClassroomClientProps) {
  return (
    <ClassroomProvider classroomId={roomId} sessionId={sessionId}>
      <ClassroomShell roomId={roomId} sessionId={sessionId} />
    </ClassroomProvider>
  );
}
