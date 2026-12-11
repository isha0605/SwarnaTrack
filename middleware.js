import { NextResponse } from 'next/server';
import { SESSION_COOKIE, verifySession } from './lib/jwt.js';

/**
 * Runs on the Edge runtime before every page and API request. The JWT
 * signature, issuer, audience and expiry are VERIFIED with jose — a token that
 * is merely well-formed (or forged) is rejected. API routes verify again.
 */
const PUBLIC_PAGES = ['/login', '/register'];
const PUBLIC_API = ['/api/auth/login', '/api/auth/register', '/api/auth/logout'];

export async function middleware(req) {
  const { pathname, search } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith('/api/')) {
    if (PUBLIC_API.includes(pathname) || session) return NextResponse.next();
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  if (PUBLIC_PAGES.includes(pathname)) {
    return session ? NextResponse.redirect(new URL('/dashboard', req.url)) : NextResponse.next();
  }

  if (!session) {
    const url = new URL('/login', req.url);
    if (pathname !== '/') url.searchParams.set('next', pathname + search);
    const res = NextResponse.redirect(url);
    if (req.cookies.get(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
    return res;
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)'],
};
