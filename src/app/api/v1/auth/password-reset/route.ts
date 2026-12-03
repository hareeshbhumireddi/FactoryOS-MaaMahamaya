import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { hashPassword, getSession, comparePasswords } from '@/lib/auth';
import { sendTransactionalEmail } from '@/lib/email';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action || 'request';

    if (action === 'request') {
      const email = typeof body.email === 'string' ? body.email.toLowerCase().trim() : '';
      const user = email
        ? await db.user.findFirst({ where: { email, deletedAt: null }, include: { company: true } })
        : null;

      if (user) {
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        await db.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await db.passwordResetToken.create({
          data: {
            companyId: user.companyId,
            userId: user.id,
            tokenHash,
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        });
        await db.auditLog.create({
          data: {
            companyId: user.companyId,
            userId: user.id,
            action: 'Password Reset Requested',
            entity: 'User',
            entityId: user.id,
            details: 'Secure password-reset token issued',
          },
        });

        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        const resetUrl = `/reset-password?token=${rawToken}`;
        await sendTransactionalEmail({
          to: user.email,
          subject: 'FactoryOS Password Reset Request',
          text: `Reset your FactoryOS password using this link (valid for 30 minutes): ${appUrl}${resetUrl}`,
          html: `<p>Reset your FactoryOS password using <a href="${appUrl}${resetUrl}">this link</a> (valid for 30 minutes).</p>`,
        });

        if (process.env.NODE_ENV !== 'production') {
          return NextResponse.json({
            success: true,
            message: 'If the account exists, reset instructions have been issued.',
            demoResetUrl: resetUrl,
            demoResetToken: rawToken,
          });
        }
      }

      return NextResponse.json({
        success: true,
        message: 'If the account exists, reset instructions have been issued.',
      });
    }

    if (action === 'reset') {
      const token = typeof body.token === 'string' ? body.token.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!token || password.length < 8) {
        return NextResponse.json({ error: 'A valid token and password of at least 8 characters are required.' }, { status: 400 });
      }

      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const reset = await db.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (!reset || reset.usedAt || reset.revokedAt || reset.expiresAt < new Date()) {
        return NextResponse.json({ error: 'Reset link is invalid, expired or already used.' }, { status: 400 });
      }

      const passwordHash = await hashPassword(password);
      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: reset.userId },
          data: {
            passwordHash,
            failedLoginAttempts: 0,
            lockedUntil: null,
            accountStatus: 'Active',
          },
        });
        await tx.passwordResetToken.update({
          where: { id: reset.id },
          data: { usedAt: new Date() },
        });
        await tx.auditLog.create({
          data: {
            companyId: reset.companyId,
            userId: reset.userId,
            action: 'Password Reset',
            entity: 'User',
            entityId: reset.userId,
            details: 'Password reset completed through one-time token',
          },
        });
      });

      return NextResponse.json({ success: true, message: 'Password updated successfully.' });
    }

    if (action === 'change') {
      const session = await getSession(req);
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 8) {
        return NextResponse.json({ error: 'New password must be at least 8 characters.' }, { status: 400 });
      }
      const user = await db.user.findUnique({ where: { id: session.userId } });
      if (!user || !user.passwordHash) {
        return NextResponse.json({ error: 'Account unavailable.' }, { status: 404 });
      }
      if (!(await comparePasswords(currentPassword, user.passwordHash))) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
      }
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(password), failedLoginAttempts: 0, lockedUntil: null },
      });
      await db.auditLog.create({
        data: {
          companyId: session.companyId,
          userId: session.userId,
          action: 'Change Password',
          entity: 'User',
          entityId: session.userId,
          details: 'User changed account password',
        },
      });
      return NextResponse.json({ success: true, message: 'Password changed successfully.' });
    }

    return NextResponse.json({ error: 'Invalid password-reset action.' }, { status: 400 });
  } catch (error) {
    console.error('Password reset error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
