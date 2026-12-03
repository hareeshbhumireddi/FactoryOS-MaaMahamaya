import { NextRequest, NextResponse } from 'next/server';
import * as jose from 'jose';
import { JWT_SECRET, normalizeRole } from './lib/auth';
import { getHomeRouteForRole } from './lib/permissions';

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const sessionToken = req.cookies.get('session')?.value;

  let session: jose.JWTPayload | null = null;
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
    const dashboardUrl = new URL(getHomeRouteForRole(role), req.url);
    return NextResponse.redirect(dashboardUrl);
  }

  // Role-Based UI Page Access Guard
  if (isAppRoute && session) {
    const rawRole = typeof session.role === 'string' ? session.role : 'Employee';
    const role = normalizeRole(rawRole);

    // Strict Employee Guard: Employees can ONLY access /app/portal
    if (role === 'Employee') {
      const allowedEmployeeRoutes = ['/app/portal'];
      const isAllowed = allowedEmployeeRoutes.some((r) => pathname === r || pathname.startsWith(`${r}/`));
      if (!isAllowed) {
        return NextResponse.redirect(new URL('/app/portal', req.url));
      }
    }

    // Supervisor Guard: Blocked from Finance, HRMS, Employees, Manager, Settings
    if (role === 'Supervisor') {
      const restrictedRoutes = ['/app/finance', '/app/hrms', '/app/employees', '/app/manager', '/app/settings'];
      if (restrictedRoutes.some((r) => pathname === r || pathname.startsWith(`${r}/`))) {
        return NextResponse.redirect(new URL('/app/supervisor', req.url));
      }
    }

    // Department Manager Guard: Blocked from Finance, HRMS, Settings
    if (role === 'Department Manager') {
      const restrictedRoutes = ['/app/finance', '/app/hrms', '/app/settings'];
      if (restrictedRoutes.some((r) => pathname === r || pathname.startsWith(`${r}/`))) {
        return NextResponse.redirect(new URL('/app/manager', req.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/app/:path*', '/login', '/register'],
};
