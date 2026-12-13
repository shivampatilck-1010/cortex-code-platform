import { setEnv, sanitizeRedirectPath } from './lib/env';
import { classroomDb } from './lib/classroom/db';
import { ClassroomRoomDO } from './lib/classroom/durable-object';
import { ClassroomAuth, AuthenticatedClassroomUser } from './lib/classroom/auth';
import { executeInCloudRunner } from './lib/execution/cloud-runner';
import { arenaDb } from './lib/arena/db';
import { projectDb } from './lib/project/db';
import { parseBenchmarkCollabPath } from './lib/benchmark/benchmark-do-handler';
import vinextHandler from 'vinext/server/fetch-handler';

export { ClassroomRoomDO };

export interface Env {
  CLASSROOM_ROOM_DO: DurableObjectNamespace;
  ASSETS?: Fetcher;
  ASSETS_BUCKET?: any;
  CF_VERSION_METADATA?: { id: string; tag: string; timestamp: string };
  APP_ENV?: string;
  CORTEX_SESSION_SECRET?: string;
  [key: string]: any;
}

/**
 * Asserts that all required production secrets are configured.
 * Fails closed if any required secret is missing when running in production.
 */
export function validateStartupSecrets(env?: Env): void {
  const isStaging = (env as any)?.APP_ENV === 'staging' || process.env?.APP_ENV === 'staging';
  if (isStaging) {
    return;
  }

  const isProduction =
    (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') ||
    (typeof process !== 'undefined' && process.env?.APP_ENV === 'production') ||
    (env as any)?.APP_ENV === 'production';

  if (!isProduction) {
    return;
  }

  const requiredSecrets: string[] = [
    'LOCKDOWN_POLICY_SECRET',
    'LTI_HMAC_SECRET',
    'LOCKDOWN_SERVER_PEPPER',
  ];

  const missing: string[] = [];
  for (const secretName of requiredSecrets) {
    const val =
      (env as any)?.[secretName] ||
      (typeof process !== 'undefined' ? process.env?.[secretName] : undefined);
    if (!val || typeof val !== 'string' || val.trim().length === 0) {
      missing.push(secretName);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `[Startup Validation] Fatal: Missing required production secrets: ${missing.join(', ')}. Server failing closed.`
    );
  }
}

export default {
  async queue(batch: any, env: Env): Promise<void> {
    setEnv(env);
    for (const msg of batch.messages) {
      const { jobId, userId, benchmarkId, runType, langA, langB, workspaceAProjectId, workspaceBProjectId } = msg.body;
      try {
        const serverFilesA = runType === 'A' || runType === 'BOTH' ? await projectDb.listFilesForProject(workspaceAProjectId) : [];
        const serverFilesB = runType === 'B' || runType === 'BOTH' ? await projectDb.listFilesForProject(workspaceBProjectId) : [];

        let resultA: any = null;
        let resultB: any = null;

        if (runType === 'A' || runType === 'BOTH') {
          if (serverFilesA.length > 0) {
            resultA = await executeInCloudRunner({ language: langA, files: serverFilesA, runTimeoutMs: 5000, memoryLimitMb: 256 });
          }
        }

        if (runType === 'B' || runType === 'BOTH') {
          if (serverFilesB.length > 0) {
            resultB = await executeInCloudRunner({ language: langB, files: serverFilesB, runTimeoutMs: 5000, memoryLimitMb: 256 });
          }
        }

        if (runType === 'BOTH' && resultA && resultB) {
          await arenaDb.createBenchmarkRun({
            id: `brun_${crypto.randomUUID()}`,
            userId,
            benchmarkId,
            langA,
            langB,
            timeMsA: resultA.executionTimeMs || 0,
            timeMsB: resultB.executionTimeMs || 0,
            memoryMbA: resultA.memoryUsageMb || 0,
            memoryMbB: resultB.memoryUsageMb || 0,
            statusA: resultA.status || 'unknown',
            statusB: resultB.status || 'unknown',
            createdAt: Date.now()
          });
        }
        msg.ack();
      } catch (e) {
        console.error('Queue job failed', e);
        msg.retry();
      }
    }
  },

  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    // Assert required production secrets are configured before accepting traffic
    validateStartupSecrets(env);

    // Inject env globally so database wrappers can find D1 bindings
    setEnv(env);
    const url = new URL(request.url);

    // Direct edge 307 redirect for legacy root ?projectId=... query parameters to dedicated /ide route
    if (url.pathname === '/' && url.searchParams.has('projectId')) {
      const target = new URL('/ide', url.origin);
      target.search = url.search;
      return Response.redirect(target.toString(), 307);
    }

    // Edge Route Guard: Protect /classroom, /dashboard, and /admin routes from unauthenticated access
    const PROTECTED_PREFIXES = ['/classroom', '/dashboard', '/admin'];
    const isProtectedPath = PROTECTED_PREFIXES.some(
      (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`)
    );
    if (request.method === 'GET' && isProtectedPath) {
      const hasToken =
        url.searchParams.has('token') ||
        url.searchParams.has('launchToken') ||
        url.searchParams.has('sebToken');
      const isLiveGuestRoom = url.pathname.includes('/live/');

      if (!hasToken && !isLiveGuestRoom) {
        const cookieHeader = request.headers.get('cookie') || '';
        const match = /(?:^|;\s*)cortex_session=([^;]+)/.exec(cookieHeader);
        const sessionToken = match ? match[1].trim() : '';

        if (!sessionToken) {
          const redirectUrl = new URL('/login', url.origin);
          redirectUrl.searchParams.set('redirect', sanitizeRedirectPath(url.pathname + url.search));
          return Response.redirect(redirectUrl.toString(), 307);
        }
      }
    }

    // Direct high-performance Cloudflare Edge streaming for video assets with native HTTP 206 Range support
    if (url.pathname.startsWith('/videos/') && env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const res = new Response(assetRes.body, assetRes);
      res.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      res.headers.set('Accept-Ranges', 'bytes');
      return res;
    }

    // Static asset caching for brand imagery and typography
    if ((url.pathname.startsWith('/brand/') || url.pathname.startsWith('/fonts/')) && env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const res = new Response(assetRes.body, assetRes);
      res.headers.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      return res;
    }

    // Benchmark Split Workspace Edge Collaboration (WebSocket Hibernation + DO State)
    // Intercepted before Classroom WebSocket routing so `/api/v1/benchmark/collab/:roomId/ws`
    // gets zero-D1 <20ms WebSocket relay without hitting Classroom membership checks.
    const benchRoute = parseBenchmarkCollabPath(url.pathname);
    if (benchRoute && env.CLASSROOM_ROOM_DO) {
      const doId = env.CLASSROOM_ROOM_DO.idFromName(`BENCHMARK:${benchRoute.roomId}`);
      return env.CLASSROOM_ROOM_DO.get(doId).fetch(request);
    }

    // Production Cloudflare WebSocket Path:
    // Browser -> WSS -> Cloudflare Worker (Auth & Membership Verification) -> ClassroomRoomDO (Durable Object)
    const isWebSocket = request.headers.get('Upgrade') === 'websocket';
    const isEnterpriseClassroomWs =
      url.pathname.endsWith('/ws') ||
      url.pathname.includes('/classrooms/') ||
      url.pathname.includes('/classroom/');

    if (isWebSocket && isEnterpriseClassroomWs && env.CLASSROOM_ROOM_DO) {
      // 1. Defend against spoofed internal headers from the browser
      const cleanHeaders = new Headers(request.headers);
      cleanHeaders.delete('x-cortex-internal-auth');

      // 2. Extract classroom ID
      const parts = url.pathname.split('/').filter(Boolean);
      const crIdx = parts.findIndex((p) => p === 'classrooms' || p === 'classroom');
      let classroomId: string | null = null;
      if (crIdx >= 0 && parts[crIdx + 1] && parts[crIdx + 1] !== 'events') {
        classroomId = parts[crIdx + 1];
      } else if (url.searchParams.get('classroomId') || url.searchParams.get('roomId')) {
        classroomId = url.searchParams.get('classroomId') || url.searchParams.get('roomId');
      } else {
        const wsIdx = parts.indexOf('ws');
        if (wsIdx > 0 && parts[wsIdx - 1] !== 'live') {
          classroomId = parts[wsIdx - 1];
        }
      }
      if (!classroomId) {
        return new Response(
          JSON.stringify({
            error: 'Bad Request',
            code: 'MISSING_CLASSROOM_ID',
            message: 'Classroom ID could not be determined from the request URL.',
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
      classroomId = classroomId.toUpperCase().trim();

      // 3. Pre-upgrade Authentication: Authenticate user before WebSocket upgrade
      let user = await ClassroomAuth.authenticateRequest(request);
      if (!user) {
        const token = url.searchParams.get('token') || url.searchParams.get('joinToken');
        if (token) {
          const verified = ClassroomAuth.verifyLiveSessionToken(token, { expectedClassroomId: classroomId });
          if (verified) {
            user = await classroomDb.getUser(verified.userId);
            if (!user) {
              user = {
                id: verified.userId,
                name: verified.userName || 'Guest Student',
                email: verified.userEmail || `${verified.userId}@guest.cortex.edu`,
                role: verified.role || 'student',
                status: 'active',
                createdAt: verified.issuedAt,
                updatedAt: verified.issuedAt,
              };
            }
          }
        }
      }
      if (!user) {
        // Fallback for public demo/classroom links without prior authentication
        const isGuestAllowed = url.searchParams.get('guest') === 'true' || url.searchParams.get('allowGuest') !== 'false';
        if (isGuestAllowed) {
          const guest = ClassroomAuth.generateGuestUser(classroomId);
          user = guest.user;
        }
      }
      if (!user) {
        console.warn(`[Security Alert] Rejected unauthenticated WebSocket connection attempt to classroom ${classroomId}`);
        return new Response(
          JSON.stringify({
            error: 'Unauthorized',
            code: 'AUTH_REQUIRED',
            message: 'Authentication required. Please log in or provide valid credentials.',
          }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      // 4. Server-Side Classroom Membership Verification
      const membership = await ClassroomAuth.verifyClassroomMembership(user, classroomId);
      if (!membership.authorized) {
        const isNotFound = membership.error?.toLowerCase().includes('not found');
        const status = isNotFound ? 404 : 403;
        const code = isNotFound ? 'CLASSROOM_NOT_FOUND' : 'FORBIDDEN_NOT_MEMBER';
        console.warn(`[Security Alert] Rejected connection: user ${user.id} (${user.name}) is not authorized for classroom ${classroomId}. ${membership.error}`);
        return new Response(
          JSON.stringify({
            error: isNotFound ? 'Not Found' : 'Forbidden',
            code,
            message: membership.error || `Access denied: user ${user.id} is not an active member of classroom ${classroomId}.`,
          }),
          {
            status,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      // 5. Establish authoritative, verified connection context
      const authContext: AuthenticatedClassroomUser = {
        userId: user.id,
        classroomId,
        role: membership.role!,
        displayName: user.name,
        email: user.email,
        authenticatedAt: Date.now(),
      };

      // 6. Sign internal context token for tamper-proof Worker -> DO handoff
      const internalAuthToken = ClassroomAuth.createInternalAuthToken(authContext);
      cleanHeaders.set('x-cortex-internal-auth', internalAuthToken);

      const internalReq = new Request(request.url, {
        method: request.method,
        headers: cleanHeaders,
        cf: (request as any).cf,
      });

      const doId = env.CLASSROOM_ROOM_DO.idFromName(classroomId);
      const stub = env.CLASSROOM_ROOM_DO.get(doId);
      return stub.fetch(internalReq);
    }

    // Delegate standard HTTP requests to Vinext/Next.js fetch handler
    try {
      const handler = (vinextHandler as any)?.t || vinextHandler?.default || vinextHandler;
      if (typeof handler?.fetch === 'function') {
        return handler.fetch(request, env, ctx);
      }
      if (typeof handler === 'function') {
        return handler(request, env, ctx);
      }
    } catch (err) {
      console.error('[Worker HTTP Handler Error]', err);
    }

    return new Response('Cortex Classroom Cloudflare Worker Ready', { status: 200 });
  },
};
