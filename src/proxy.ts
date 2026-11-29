import { NextRequest, NextResponse } from 'next/server';
import * as jose from 'jose';
import { JWT_SECRET } from './lib/auth';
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
    const role = typeof session.role === 'string' ? session.role : 'Employee';

    // Strict Employee Guard: Employees can ONLY access /app/portal (and personal documents/settings)
    if (role === 'Employee') {
      const allowedEmployeeRoutes = ['/app/portal', '/app/documents', '/app/settings'];
      const isAllowed = allowedEmployeeRoutes.some((r) => pathname === r || pathname.startsWith(`${r}/`));
      if (!isAllowed) {
        return NextResponse.redirect(new URL('/app/portal', req.url));
      }
    }

    // Supervisor Guard: Can access /app/supervisor, production, machines, inventory, documents
    if (role === 'Supervisor') {
      const restrictedRoutes = ['/app/finance', '/app/hrms', '/app/employees'];
      if (restrictedRoutes.some((r) => pathname === r || pathname.startsWith(`${r}/`))) {
        return NextResponse.redirect(new URL('/app/supervisor', req.url));
      }
    }

    // Department Manager Guard: Can access /app/manager, supervisor, production, machines, inventory, reports
    if (role === 'Department Manager') {
      const restrictedRoutes = ['/app/finance', '/app/hrms'];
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
