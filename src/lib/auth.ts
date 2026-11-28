import * as jose from 'jose';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';

const secret = process.env.JWT_SECRET;
if (!secret && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be configured in production');
}
export const JWT_SECRET = new TextEncoder().encode(
  secret || 'local-development-only-factoryos-secret',
);

export interface UserSession {
  userId: string;
  email: string;
  name: string;
  role: string; // Super Admin, Company Admin, HR Admin, Department Manager, Supervisor, Employee (and legacy Owner, Admin, Manager, etc.)
  companyId: string;
  employeeId?: string;
  departmentId?: string;
}

// Hashing Functions
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePasswords(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Session JWT Handling
export async function createSessionToken(user: UserSession): Promise<string> {
  return new jose.SignJWT({ ...user })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(JWT_SECRET);
}

export async function verifySessionToken(token: string): Promise<UserSession | null> {
  try {
    const { payload } = await jose.jwtVerify(token, JWT_SECRET);
    return payload as unknown as UserSession;
  } catch {
    return null;
  }
}

// Get session from request cookies or Authorization header
export async function getSession(req: NextRequest): Promise<UserSession | null> {
  const token = req.cookies.get('session')?.value || req.headers.get('authorization')?.replace('Bearer ', '');
  if (!token) return null;
  return verifySessionToken(token);
}

// Role checking helper
export function checkRole(userRole: string, allowedRoles: string[]): boolean {
  if (userRole === 'Super Admin' || userRole === 'Owner') return true;
  return allowedRoles.includes(userRole);
}

// Normalized role identifier
export function normalizeRole(role: string): string {
  switch (role) {
    case 'Owner':
    case 'Admin':
      return 'Company Admin';
    case 'Manager':
      return 'Department Manager';
    case 'HR':
      return 'HR Admin';
    case 'Production':
      return 'Supervisor';
    case 'Worker':
    case 'Viewer':
      return 'Employee';
    default:
      return role;
  }
}

// Set session cookie
export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set('session', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24, // 1 day
    path: '/',
  });
}

// Clear session cookie
export function clearSessionCookie(res: NextResponse) {
  res.cookies.set('session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
}
