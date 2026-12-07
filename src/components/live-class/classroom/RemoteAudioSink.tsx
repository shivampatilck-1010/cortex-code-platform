'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { Volume2 } from 'lucide-react';

interface PeerAudioElementProps {
  stream: MediaStream;
  outputDeviceId?: string;
  onAutoplayBlocked: () => void;
  unlockSignal: number;
}

const PeerAudioElement: React.FC<PeerAudioElementProps> = ({
  stream,
  outputDeviceId,
  onAutoplayBlocked,
  unlockSignal,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }

    if (outputDeviceId && outputDeviceId !== 'default' && typeof (el as any).setSinkId === 'function') {
      (el as any).setSinkId(outputDeviceId).catch(() => {});
    }

    el.play().catch((err) => {
      if (err?.name === 'NotAllowedError') {
        onAutoplayBlocked();
      }
    });
  }, [stream, outputDeviceId, onAutoplayBlocked, unlockSignal]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
};

/**
 * Top-level hidden audio sink so remote voices continue playing smoothly
 * across Stage, Code Studio, Whiteboard, Slides, Labs, and Files without echo or cutoffs.
 */
export const RemoteAudioSink: React.FC = () => {
  const { remoteStreams, remoteScreenStreams, deviceState, streamRevision } = useClassroom();
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [unlockSignal, setUnlockSignal] = useState(0);

  const audioStreams = React.useMemo(() => {
    const entries: Array<{ key: string; stream: MediaStream }> = [];
    remoteStreams.forEach((stream, peerId) => {
      if (stream.getAudioTracks().some((t) => t.readyState === 'live')) {
        entries.push({ key: `peer-${peerId}`, stream });
      }
    });
    remoteScreenStreams.forEach((stream, peerId) => {
      if (stream.getAudioTracks().some((t) => t.readyState === 'live')) {
        entries.push({ key: `screen-${peerId}`, stream });
      }
    });
    return entries;
    // streamRevision forces re-evaluation when tracks mutate inside WebRTC streams
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteStreams, remoteScreenStreams, streamRevision]);

  const handleUnlockAudio = React.useCallback(() => {
    setAutoplayBlocked(false);
    setUnlockSignal((n) => n + 1);
  }, []);

  const handleAutoplayBlocked = React.useCallback(() => {
    setAutoplayBlocked(true);
  }, []);

  useEffect(() => {
    if (audioStreams.length === 0 && autoplayBlocked) {
      setAutoplayBlocked(false);
    }
  }, [audioStreams.length, autoplayBlocked]);

  useEffect(() => {
    if (!autoplayBlocked || audioStreams.length === 0 || typeof window === 'undefined') return;
    const onGesture = () => handleUnlockAudio();
    window.addEventListener('pointerdown', onGesture, { once: true, passive: true });
    window.addEventListener('keydown', onGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, [autoplayBlocked, audioStreams.length, handleUnlockAudio]);

  return (
    <>
      {audioStreams.map(({ key, stream }) => (
        <PeerAudioElement
          key={key}
          stream={stream}
          outputDeviceId={deviceState.audioOutputDeviceId}
          onAutoplayBlocked={handleAutoplayBlocked}
          unlockSignal={unlockSignal}
        />
      ))}

      {autoplayBlocked && audioStreams.length > 0 && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50">
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="flex items-center space-x-2 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold shadow-xl cursor-pointer transition"
          >
            <Volume2 className="w-4 h-4" />
            <span>Click to enable classroom audio</span>
          </button>
        </div>
      )}
    </>
  );
};
