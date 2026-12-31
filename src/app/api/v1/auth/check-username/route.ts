import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { rateLimiter } from '@/lib/classroom/rate-limiter';
import { CORTEX_ID_REGEX } from '@/lib/auth/email-otp';
import { getCacheValue, setCacheValue } from '@/lib/cache/redis';

export async function GET(req: NextRequest) {
  try {
    const isProd = process.env.NODE_ENV === 'production';
    const clientIp =
      req.headers.get('cf-connecting-ip') ||
      (!isProd ? req.headers.get('x-forwarded-for')?.split(',')[0].trim() : null) ||
      '127.0.0.1';

    const rateCheck = await rateLimiter.checkDistributed(`check_username:${clientIp}`, 60, 60000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: 'Too many requests' },
        {
          status: 429,
          headers: {
            'Retry-After': String(rateCheck.retryAfterSec),
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    const rawUsername = req.nextUrl.searchParams.get('username') || '';
    const trimmed = rawUsername.trim();

    if (!CORTEX_ID_REGEX.test(trimmed)) {
      return NextResponse.json(
        {
          available: false,
          valid: false,
          username: trimmed,
          reason: '3-20 characters, alphanumeric and underscores only.',
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const normalized = trimmed.toUpperCase();
    const cacheKey = `username:exists:${normalized}`;
    const cachedValue = await getCacheValue(cacheKey);

    if (cachedValue === '1' || cachedValue === '0') {
      const taken = cachedValue === '1';
      return NextResponse.json(
        {
          available: !taken,
          valid: true,
          username: normalized,
          reason: taken ? 'Username is already taken' : 'Username is available',
          cached: true,
        },
        {
          headers: {
            'Cache-Control': 'no-store',
            'X-Cache': 'HIT',
          },
        }
      );
    }

    const existing = await classroomDb.getUserByCortexId(normalized);
    await setCacheValue(cacheKey, existing ? '1' : '0', existing ? 600 : 60);

    return NextResponse.json(
      {
        available: !existing,
        valid: true,
        username: normalized,
        reason: existing ? 'Username is already taken' : 'Username is available',
        cached: false,
      },
      {
        headers: {
          'Cache-Control': 'no-store',
          'X-Cache': 'MISS',
        },
      }
    );
  } catch (err) {
    console.error('[check-username] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
