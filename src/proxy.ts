import { NextResponse, type NextRequest } from 'next/server';

const LOCAL = /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

/**
 * The app has no sign-in because only this computer can reach it. That makes other websites open in
 * the same browser the main threat, so refuse unknown host names and any request started by another site.
 */
export function proxy(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  const origin = req.headers.get('origin');
  const site = req.headers.get('sec-fetch-site');
  const write = req.method !== 'GET' && req.method !== 'HEAD';
  const crossSite = site !== null && site !== 'same-origin' && site !== 'none';
  if (!LOCAL.test(host) || (origin !== null && origin !== `http://${host}`) || (write && origin === null)
    || (crossSite && (write || req.headers.get('sec-fetch-mode') !== 'navigate' || req.nextUrl.pathname.startsWith('/api/')))) {
    return new NextResponse('Refused', { status: 403 });
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`, "img-src 'self' data:", "connect-src 'self'", "object-src 'none'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', csp);
  res.headers.set('x-content-type-options', 'nosniff');
  res.headers.set('referrer-policy', 'no-referrer');
  res.headers.set('cache-control', 'no-store');
  return res;
}

export const config = { matcher: ['/((?!_next/static).*)'] };
