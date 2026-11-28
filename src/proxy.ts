import { NextRequest, NextResponse } from 'next/server';
import * as jose from 'jose';
import { JWT_SECRET } from './lib/auth';

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const sessionToken = req.cookies.get('session')?.value;

  let session = null;
  if (sessionToken) {
    try {
      const { payload } = await jose.jwtVerify(sessionToken, JWT_SECRET);
      session = payload;
    } catch {
      // Invalid token
    }
  }

  const isAppRoute = pathname.startsWith('/app');
  const isAuthRoute = pathname === '/login' || pathname === '/register';

  if (isAppRoute && !session) {
    // Redirect to login if trying to access app and not logged in
    const loginUrl = new URL('/login', req.url);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute && session) {
    const role = typeof session.role === 'string' ? session.role : 'Employee';
    const dashboardUrl = new URL(
      role === 'Employee' ? '/app/portal'
        : role === 'Supervisor' ? '/app/supervisor'
          : role === 'Department Manager' ? '/app/manager'
            : role === 'HR Admin' ? '/app/hrms'
              : '/app/dashboard',
      req.url,
    );
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/app/:path*', '/login', '/register'],
};
