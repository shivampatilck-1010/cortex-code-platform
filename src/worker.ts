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
      return new Response(null, {
        status: 307,
        headers: {
          Location: target.toString(),
          'X-Robots-Tag': 'noindex, nofollow',
          'Cache-Control': 'private, no-store',
        },
      });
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
          return new Response(null, {
            status: 307,
            headers: {
              Location: redirectUrl.toString(),
              'X-Robots-Tag': 'noindex, nofollow',
              'Cache-Control': 'private, no-store',
            },
          });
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
      if (!/^[a-zA-Z0-9_-]{3,64}$/.test(benchRoute.roomId)) {
        return new Response(JSON.stringify({ error: 'Invalid benchmark roomId' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (request.headers.get('Upgrade') === 'websocket') {
        const origin = request.headers.get('Origin');
        if (origin && origin !== url.origin) {
          return new Response(JSON.stringify({ error: 'Cross-origin WebSocket rejected' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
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
      // 0. CSWSH defense: reject cross-origin browser WebSocket upgrades
      const wsOrigin = request.headers.get('Origin');
      if (wsOrigin && wsOrigin !== url.origin) {
        return new Response(
          JSON.stringify({ error: 'Forbidden', code: 'INVALID_ORIGIN', message: 'Cross-origin WebSocket upgrade rejected.' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }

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
            const isGuestToken =
              verified.userId.startsWith('guest_') ||
              (verified.userEmail || '').endsWith('@guest.cortex.edu');
            if (!isGuestToken) {
              const dbUser = await classroomDb.getUser(verified.userId);
              if (dbUser && dbUser.status === 'active') {
                user = { ...dbUser, scopedClassroomId: verified.classroomId };
              }
            } else {
              user = {
                id: verified.userId,
                name: verified.userName || 'Guest Student',
                email: verified.userEmail || `${verified.userId}@guest.cortex.edu`,
                role: 'student',
                status: 'active',
                isGuest: true,
                scopedClassroomId: verified.classroomId,
                createdAt: verified.issuedAt,
                updatedAt: verified.issuedAt,
              };
            }
          }
        }
      }
      if (!user && url.searchParams.get('guest') === 'true') {
        const targetRoom =
          (await classroomDb.getClassroom(classroomId)) ||
          (await classroomDb.getClassroom(url.pathname.split('/').filter(Boolean)[3] || classroomId));
        if (targetRoom?.settings?.allowPublicGuest === true && targetRoom.status !== 'archived') {
          const guest = ClassroomAuth.generateGuestUser(classroomId);
          user = { ...guest.user, scopedClassroomId: classroomId };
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

    // Sync Cloudflare Worker env bindings onto globalThis.env so runtime helpers
    // (such as getSiteUrl() in src/config/seo.ts) see APP_ENV & NEXT_PUBLIC_APP_URL.
    try {
      (globalThis as { env?: unknown }).env = env;
    } catch {
      // Ignore read-only globalThis edge cases
    }

    // Delegate standard HTTP requests to Vinext/Next.js fetch handler
    try {
      const collapsedAssetPath = url.pathname.replace(/\/{2,}/g, '/');
      const forwardRequest =
        (request.method === 'GET' || request.method === 'HEAD') &&
        collapsedAssetPath !== url.pathname &&
        (collapsedAssetPath === '/sitemap.xml' || collapsedAssetPath === '/robots.txt')
          ? new Request(new URL(collapsedAssetPath + url.search, url.origin).toString(), {
              method: request.method,
              headers: request.headers,
            })
          : request;

      const handler = (vinextHandler as any)?.t || vinextHandler?.default || vinextHandler;
      const rawPromise =
        typeof handler?.fetch === 'function'
          ? handler.fetch(forwardRequest, env, ctx)
          : typeof handler === 'function'
            ? handler(forwardRequest, env, ctx)
            : null;
      if (rawPromise) {
        return Promise.resolve(rawPromise).then((response: Response) => {
          if (!response) return response;

          const forwardUrl = new URL(forwardRequest.url);
          const pathname = forwardUrl.pathname;
          const headers = new Headers(response.headers);
          let modified = false;

          // Defense-in-depth X-Robots-Tag for API, auth, and private classroom/exam routes
          const isNoindexPath =
            pathname.startsWith('/api/') ||
            pathname === '/api' ||
            pathname.startsWith('/classroom') ||
            pathname.startsWith('/admin') ||
            pathname.startsWith('/room') ||
            pathname.startsWith('/lockdown/workspace') ||
            pathname === '/dashboard' ||
            pathname.startsWith('/dashboard/') ||
            pathname === '/files' ||
            pathname.startsWith('/files/') ||
            pathname === '/login' ||
            pathname === '/register' ||
            pathname === '/forgot-password' ||
            pathname === '/reset-password';

          if (isNoindexPath && !headers.has('x-robots-tag')) {
            headers.set('X-Robots-Tag', 'noindex, nofollow');
            modified = true;
          }

          // Normalize Cache-Control for unauthenticated 200 GET responses on public SEO assets & routes
          const isPublicSeoAsset = pathname === '/robots.txt' || pathname === '/sitemap.xml';
          const isPublicSeoPage =
            pathname === '/' ||
            pathname.startsWith('/suites/') ||
            pathname === '/ide' ||
            pathname === '/learn' ||
            pathname.startsWith('/learn/') ||
            pathname === '/challenges' ||
            pathname.startsWith('/challenges/') ||
            pathname === '/security' ||
            pathname === '/privacy' ||
            pathname === '/terms' ||
            pathname === '/compare' ||
            pathname === '/lockdown' ||
            pathname === '/lockdown/download' ||
            pathname.endsWith('-online-compiler') ||
            pathname === '/sql-online-editor';

          const cookieHeader = request.headers.get('cookie') || '';
          const hasAuthContext =
            cookieHeader.includes('cortex') || Boolean(request.headers.get('authorization'));
          const isRscRequest =
            request.headers.has('rsc') ||
            forwardUrl.searchParams.has('_rsc') ||
            forwardUrl.searchParams.has('__rsc');

          if (
            request.method === 'GET' &&
            response.status === 200 &&
            !headers.has('set-cookie') &&
            !hasAuthContext &&
            !isRscRequest &&
            (isPublicSeoAsset || isPublicSeoPage)
          ) {
            const existingCc = (headers.get('cache-control') || '').toLowerCase();
            if (!existingCc || existingCc.includes('no-store') || existingCc.includes('private')) {
              headers.set(
                'Cache-Control',
                'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'
              );
              modified = true;
            }
            if (isPublicSeoAsset) {
              headers.set('Vary', 'Accept-Encoding');
              if (pathname === '/sitemap.xml') {
                headers.set('Content-Type', 'application/xml; charset=utf-8');
              }
              modified = true;
            }
          }

          return modified
            ? new Response(response.body, {
                status: response.status,
                statusText: response.statusText,
                headers,
              })
            : response;
        });
      }
    } catch (err) {
      console.error('[Worker HTTP Handler Error]', err);
    }

    return new Response('Cortex Classroom Cloudflare Worker Ready', { status: 200 });
  },
};
