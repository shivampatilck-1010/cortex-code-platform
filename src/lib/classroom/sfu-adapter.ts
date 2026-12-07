import { getRuntimeVar } from '@/lib/env';
import type { IceServerResult } from './ice-servers';
import { signPurposePayload } from './security';

export type SfuProvider = 'none' | 'cloudflare_calls' | 'livekit' | 'custom';
export type LiveMediaTopology = 'mesh' | 'sfu';

export interface LiveTransportDescriptor {
  recommendedTopology: LiveMediaTopology;
  sfuConfigured: boolean;
  provider: SfuProvider;
  endpoint?: string;
  appId?: string;
  meshMaxPeers: number;
  activePeerCount: number;
  reason: string;
}

export interface IceServerDiagnostics {
  mode: IceServerResult['mode'];
  isTurnConfigured: boolean;
  stunServerCount: number;
  turnServerCount: number;
  ttlRemainingSec: number;
  warnings: string[];
}

export interface SfuJoinDescriptor {
  topology: LiveMediaTopology;
  sfuConfigured: boolean;
  provider: SfuProvider;
  endpoint?: string;
  roomName: string;
  token?: string;
  expiresAt?: number;
  meshFallbackReason?: string;
}

function getSfuConfig() {
  const rawProvider = (getRuntimeVar('CORTEX_SFU_PROVIDER') || 'none').toLowerCase().trim();
  const provider: SfuProvider =
    rawProvider === 'cloudflare_calls' || rawProvider === 'livekit' || rawProvider === 'custom'
      ? rawProvider
      : 'none';
  const endpoint = getRuntimeVar('CORTEX_SFU_ENDPOINT') || '';
  const appId = getRuntimeVar('CORTEX_SFU_APP_ID') || '';
  const appSecret = getRuntimeVar('CORTEX_SFU_APP_SECRET') || '';
  const rawThreshold = Number(getRuntimeVar('CORTEX_SFU_MESH_THRESHOLD') || '6');
  const meshMaxPeers = Number.isFinite(rawThreshold) && rawThreshold >= 2 ? Math.min(20, Math.floor(rawThreshold)) : 6;

  const sfuConfigured = Boolean(
    provider !== 'none' &&
    endpoint.trim() &&
    (provider === 'cloudflare_calls' ? appId.trim() : true)
  );

  return {
    provider,
    endpoint: endpoint.trim() || undefined,
    appId: appId.trim() || undefined,
    appSecret: appSecret.trim() || undefined,
    meshMaxPeers,
    sfuConfigured,
  };
}

/**
 * Determines whether a live classroom should run P2P WebRTC Mesh or escalate to SFU.
 */
export function resolveLiveMediaTransport(params: {
  classroomId: string;
  activePeerCount?: number;
}): LiveTransportDescriptor {
  const cfg = getSfuConfig();
  const activePeerCount = Math.max(0, Math.floor(params.activePeerCount || 0));

  if (cfg.sfuConfigured && activePeerCount > cfg.meshMaxPeers) {
    return {
      recommendedTopology: 'sfu',
      sfuConfigured: true,
      provider: cfg.provider,
      endpoint: cfg.endpoint,
      appId: cfg.appId,
      meshMaxPeers: cfg.meshMaxPeers,
      activePeerCount,
      reason: `Active peer count (${activePeerCount}) exceeds P2P mesh threshold (${cfg.meshMaxPeers}).`,
    };
  }

  return {
    recommendedTopology: 'mesh',
    sfuConfigured: cfg.sfuConfigured,
    provider: cfg.provider,
    endpoint: cfg.sfuConfigured ? cfg.endpoint : undefined,
    appId: cfg.sfuConfigured ? cfg.appId : undefined,
    meshMaxPeers: cfg.meshMaxPeers,
    activePeerCount,
    reason: cfg.sfuConfigured
      ? `P2P mesh optimal for <= ${cfg.meshMaxPeers} active peers (SFU ready for automatic handoff).`
      : 'Running adaptive P2P WebRTC mesh (set CORTEX_SFU_PROVIDER and CORTEX_SFU_ENDPOINT to enable SFU scaling).',
  };
}

/**
 * Issues a short-lived SFU join token/descriptor for authenticated participants when SFU is configured.
 * Falls back cleanly to P2P mesh descriptor when SFU credentials are not configured.
 */
export function createSfuParticipantSession(params: {
  classroomId: string;
  userId: string;
  userName: string;
  role: 'teacher' | 'student';
  activePeerCount?: number;
}): SfuJoinDescriptor {
  const cfg = getSfuConfig();
  const normRoom = `cls_${params.classroomId.toUpperCase().trim()}`;

  if (!cfg.sfuConfigured) {
    return {
      topology: 'mesh',
      sfuConfigured: false,
      provider: 'none',
      roomName: normRoom,
      meshFallbackReason: 'SFU provider credentials not configured; using P2P mesh.',
    };
  }

  const now = Date.now();
  const expiresAt = now + 2 * 60 * 60 * 1000;
  const token = signPurposePayload('internal_rpc', {
    provider: cfg.provider,
    room: normRoom,
    sub: params.userId,
    name: params.userName,
    role: params.role,
    canPublish: true,
    canSubscribe: true,
    iat: now,
    exp: expiresAt,
  });

  return {
    topology: (params.activePeerCount || 0) > cfg.meshMaxPeers ? 'sfu' : 'mesh',
    sfuConfigured: true,
    provider: cfg.provider,
    endpoint: cfg.endpoint,
    roomName: normRoom,
    token,
    expiresAt,
  };
}

/**
 * Inspects ICE server readiness and surfaces actionable TURN/STUN diagnostics.
 */
export function inspectIceServerDiagnostics(iceResult: IceServerResult): IceServerDiagnostics {
  let stunServerCount = 0;
  let turnServerCount = 0;

  for (const entry of iceResult.iceServers || []) {
    const urls = Array.isArray(entry.urls) ? entry.urls : [entry.urls];
    for (const url of urls) {
      if (typeof url !== 'string') continue;
      const lower = url.toLowerCase();
      if (lower.startsWith('turn:') || lower.startsWith('turns:')) {
        turnServerCount++;
      } else if (lower.startsWith('stun:')) {
        stunServerCount++;
      }
    }
  }

  const ttlRemainingSec = Math.max(0, Math.floor((iceResult.expiresAt - Date.now()) / 1000));
  const warnings: string[] = [];

  if (!iceResult.isTurnConfigured || turnServerCount === 0) {
    warnings.push(
      'STUN-only fallback active: symmetric NAT or strict campus firewalls may block direct P2P media without CORTEX_TURN_URLS.'
    );
  }
  if (stunServerCount === 0) {
    warnings.push('No STUN servers present in ICE configuration.');
  }

  return {
    mode: iceResult.mode,
    isTurnConfigured: Boolean(iceResult.isTurnConfigured && turnServerCount > 0),
    stunServerCount,
    turnServerCount,
    ttlRemainingSec,
    warnings,
  };
}
