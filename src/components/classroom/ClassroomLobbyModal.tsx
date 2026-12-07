'use client';

import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { 
  Users, 
  Crown, 
  Copy, 
  Check, 
  QrCode, 
  ArrowRight, 
  ShieldCheck,
  X
} from 'lucide-react';
import { ClassroomRole } from '@/lib/classroom/types';
import { requestBrowserFullscreen } from '@/lib/classroom/useClassroomFullscreen';
import { copyTextSafely } from '@/lib/classroom/clipboard';

interface ClassroomLobbyModalProps {
  isOpen: boolean;
  onClose?: () => void;
  defaultRoomId?: string;
  onCreateRoom: (adminName: string) => Promise<any>;
  onJoinRoom: (roomId: string, name: string, role?: ClassroomRole) => Promise<any>;
  onEnterRoom?: (roomId: string) => void;
}

export const ClassroomLobbyModal: React.FC<ClassroomLobbyModalProps> = ({
  isOpen,
  onClose,
  defaultRoomId = '',
  onCreateRoom,
  onJoinRoom,
  onEnterRoom,
}) => {
  const [activeTab, setActiveTab] = useState<'join' | 'create'>(defaultRoomId ? 'join' : 'join');
  
  // Join form
  const [roomId, setRoomId] = useState(defaultRoomId);
  const [userName, setUserName] = useState('');
  const [selectedRole, setSelectedRole] = useState<ClassroomRole>('user');
  
  // Create form
  const [adminName, setAdminName] = useState('');

  useEffect(() => {
    if (defaultRoomId) {
      setRoomId(defaultRoomId);
      setActiveTab('join');
    }
  }, [defaultRoomId]);

  // Result state
  const [createdInfo, setCreatedInfo] = useState<{ roomId: string; inviteUrl: string; participantId?: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (createdInfo) {
      const fullUrl = createdInfo.inviteUrl?.startsWith('http')
        ? createdInfo.inviteUrl
        : `${typeof window !== 'undefined' ? window.location.origin : ''}${createdInfo.inviteUrl}`;

      QRCode.toDataURL(fullUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff',
        },
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.error('Error generating QR code', err));
    }
  }, [createdInfo]);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminName.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await onCreateRoom(adminName.trim());
      setCreatedInfo({
        roomId: res.roomId,
        inviteUrl: res.inviteUrl,
        participantId: res.participantId,
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to create classroom');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId.trim() || !userName.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      try {
        await requestBrowserFullscreen();
      } catch {}
      await onJoinRoom(roomId.trim(), userName.trim(), selectedRole);
    } catch (err: any) {
      setError(err?.message || 'Failed to join classroom');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (onClose && e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in select-none"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={defaultRoomId ? 'Classroom Invitation' : 'Cortex Classroom'}
        className="bg-[#121318] border border-[#262834] rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#20222d] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#ff9100]/10 border border-[#ff9100]/30 flex items-center justify-center text-[#ff9100]">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-base text-gray-100">
                {defaultRoomId ? 'Classroom Invitation' : 'Cortex Classroom'}
              </h2>
              <p className="text-xs text-[#737373]">
                {defaultRoomId ? `You are invited to join ${defaultRoomId}` : 'Collaborative Coding & Workspace Arena'}
              </p>
            </div>
          </div>

          {onClose && (
            <button onClick={onClose} className="p-1 rounded text-[#737373] hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tab Toggle (Only shown when not invited to a specific room) */}
        {!createdInfo && !defaultRoomId && (
          <div className="flex border-b border-[#20222d] bg-[#0e0f13] text-xs font-heading font-semibold">
            <button
              type="button"
              onClick={() => { setActiveTab('join'); setError(null); }}
              className={`flex-1 py-3 text-center transition ${
                activeTab === 'join'
                  ? 'text-[#ff9100] border-b-2 border-[#ff9100] bg-[#14151b]'
                  : 'text-[#737373] hover:text-[#E5E5E5]'
              }`}
            >
              Join Classroom
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('create'); setError(null); }}
              className={`flex-1 py-3 text-center transition flex items-center justify-center space-x-1.5 ${
                activeTab === 'create'
                  ? 'text-amber-400 border-b-2 border-amber-400 bg-[#14151b]'
                  : 'text-[#737373] hover:text-[#E5E5E5]'
              }`}
            >
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span>Create (Admin)</span>
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-950/40 border border-rose-800/50 rounded-lg text-rose-300 text-xs">
              {error}
            </div>
          )}

          {/* Success Created Screen */}
          {createdInfo ? (
            <div className="space-y-4 animate-in fade-in">
              <div className="text-center space-y-1">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-heading font-bold text-gray-100">
                  Classroom Created Successfully!
                </h3>
                <p className="text-xs text-[#737373]">Share the invite link or Room ID with your students.</p>
              </div>

              {/* Room ID & Link Cards */}
              <div className="space-y-2.5 bg-[#171920] p-4 rounded-xl border border-[#262834]">
                <div>
                  <span className="text-[11px] text-[#737373] font-semibold block uppercase">Room ID:</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-mono font-bold text-base text-[#ff9100] tracking-wider">
                      {createdInfo.roomId}
                    </span>
                    <button
                      onClick={async () => {
                        const ok = await copyTextSafely(createdInfo.roomId);
                        if (ok) {
                          setCopiedId(true);
                          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                          copyTimerRef.current = setTimeout(() => setCopiedId(false), 1500);
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-[#22242f] hover:bg-[#2c2f3d] text-xs text-[#E5E5E5] transition flex items-center space-x-1"
                    >
                      {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#242633]">
                  <span className="text-[11px] text-[#737373] font-semibold block uppercase">Invite Link:</span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-mono text-xs text-[#A3A3A3] truncate mr-2">
                      {createdInfo.inviteUrl}
                    </span>
                    <button
                      onClick={async () => {
                        const ok = await copyTextSafely(createdInfo.inviteUrl);
                        if (ok) {
                          setCopiedLink(true);
                          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                          copyTimerRef.current = setTimeout(() => setCopiedLink(false), 1500);
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-[#ff9100] hover:bg-[#e08000] text-xs font-bold text-black transition flex items-center space-x-1 flex-shrink-0"
                    >
                      {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#242633] flex justify-between items-center text-xs text-[#737373]">
                  <button
                    onClick={() => setShowQR(!showQR)}
                    className="flex items-center space-x-1 hover:text-[#E5E5E5] transition"
                  >
                    <QrCode className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{showQR ? 'Hide QR Code' : 'Show QR Code'}</span>
                  </button>
                </div>

                {showQR && (
                  <div className="p-4 bg-white rounded-xl flex flex-col items-center justify-center mx-auto w-56 mt-2 shadow-xl border border-gray-300 animate-in zoom-in-95">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Scan QR code with Google Lens or camera to join classroom"
                        className="w-48 h-48 object-contain rounded"
                      />
                    ) : (
                      <div className="w-48 h-48 flex items-center justify-center text-xs text-gray-500 font-medium">
                        Generating QR Code...
                      </div>
                    )}
                    <div className="mt-2 text-center">
                      <span className="text-xs font-bold text-gray-900 block">Scan to Join on Mobile</span>
                      <span className="text-[10px] text-gray-500">Compatible with Google Lens &amp; Phone Camera</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  onClick={async () => {
                    try {
                      await requestBrowserFullscreen();
                    } catch {}
                    if (createdInfo) {
                      try {
                        await fetch(`/api/v1/classroom/${encodeURIComponent(createdInfo.roomId)}`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'start_classroom', participantId: createdInfo.participantId || '' }),
                        });
                      } catch (err) {
                        console.error('Failed to signal start_classroom', err);
                      }
                      if (onEnterRoom) {
                        onEnterRoom(createdInfo.roomId);
                      } else {
                        window.location.href = `/classroom/${encodeURIComponent(createdInfo.roomId)}`;
                      }
                    }
                    if (onClose) onClose();
                  }}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-heading font-bold text-xs transition shadow-md"
                >
                  Enter Classroom Arena -&gt;
                </button>
              </div>
            </div>
          ) : activeTab === 'join' ? (
            /* Join Form */
            <form onSubmit={handleJoin} className="space-y-4">
              {defaultRoomId ? (
                <div className="p-3 bg-[#161722] border border-[#27293a] rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#737373] uppercase tracking-wider">
                      Invited Room:
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 px-2 py-0.5 rounded-full font-bold">
                      Verified Room
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-base text-[#ff9100] tracking-wider">
                      {roomId}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextSafely(roomId);
                        if (ok) {
                          setCopiedId(true);
                          if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                          copyTimerRef.current = setTimeout(() => setCopiedId(false), 1500);
                        }
                      }}
                      className="px-2 py-0.5 rounded bg-[#212330] hover:bg-[#2c3042] text-[11px] text-[#A3A3A3] transition flex items-center space-x-1"
                    >
                      {copiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#A3A3A3] block">Classroom Room ID</label>
                  <input
                    type="text"
                    placeholder="e.g. CORTEX-7K92"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-[#171920] border border-[#2b2d39] rounded-lg text-xs font-mono font-bold text-[#ff9100] placeholder-gray-600 focus:outline-none focus:border-[#ff9100]"
                    required
                  />
                </div>
              )}

              {/* Role & Login resolution */}
              {defaultRoomId ? (
                <div className="space-y-3">
                  <div className="p-3 bg-[#151620] border border-[#27293a] rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 flex-shrink-0">
                        <Crown className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-gray-200 block truncate">Teacher or Enrolled Member?</span>
                        <span className="text-[11px] text-[#737373] block truncate">Sign in to automatically apply your account role.</span>
                      </div>
                    </div>
                    <a
                      href={`/login?redirect=${encodeURIComponent(`/classroom/${roomId}`)}`}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-semibold transition flex-shrink-0"
                    >
                      Sign In →
                    </a>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#A3A3A3] block">Or Continue as Guest Student</label>
                    <input
                      type="text"
                      placeholder="Enter your name (e.g. Shivam)"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      autoFocus
                      className="w-full px-3 py-2 bg-[#171920] border border-[#2b2d39] rounded-lg text-xs text-[#E5E5E5] placeholder-gray-600 focus:outline-none focus:border-[#ff9100]"
                      required
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#A3A3A3] block">Your Display Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Shivam"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    autoFocus
                    className="w-full px-3 py-2 bg-[#171920] border border-[#2b2d39] rounded-lg text-xs text-[#E5E5E5] placeholder-gray-600 focus:outline-none focus:border-[#ff9100]"
                    required
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || !roomId.trim() || !userName.trim()}
                className="w-full py-2.5 rounded-lg font-heading font-bold text-xs transition shadow-md disabled:opacity-50 flex items-center justify-center space-x-1.5 text-black bg-[#ff9100] hover:bg-[#e08000]"
              >
                <span>
                  {isLoading
                    ? 'Connecting to Classroom...'
                    : 'Join Classroom as Student'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            /* Create Form */
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#A3A3A3] block">Your Name (Admin)</label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Sharma"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#171920] border border-[#2b2d39] rounded-lg text-xs text-[#E5E5E5] placeholder-gray-600 focus:outline-none focus:border-amber-400"
                  required
                />
                <span className="text-[11px] text-[#737373]">
                  You will have full classroom management access and workspace monitoring privileges.
                </span>
              </div>

              <button
                type="submit"
                disabled={isLoading || !adminName.trim()}
                className="w-full py-2.5 rounded-lg bg-[#FF9100] hover:bg-[#FF9100]/90 text-[#0B0C0E] font-semibold text-xs transition disabled:opacity-50 flex items-center justify-center space-x-1.5"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>{isLoading ? 'Generating Room...' : 'Create Classroom'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
