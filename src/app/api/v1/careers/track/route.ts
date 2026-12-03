import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSlidingRateLimit, getClientIpKey } from '@/lib/rate-limit';

export async function GET(req: NextRequest) {
  try {
    const ipKey = getClientIpKey(req.headers);
    const rate = checkSlidingRateLimit(`careers-track:${ipKey}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many tracking requests. Please try again shortly.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const { searchParams } = new URL(req.url);
    const token = (searchParams.get('token') || '').trim();
    if (!token || token.length < 32) {
      return NextResponse.json({ error: 'Valid tracking token is required.' }, { status: 400 });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await db.candidateTrackingToken.findUnique({
      where: { tokenHash },
      include: {
        candidate: {
          include: {
            jobOpening: {
              select: {
                title: true,
                department: { select: { name: true } },
              },
            },
            interviews: {
              select: {
                id: true,
                title: true,
                interviewType: true,
                roundNumber: true,
                scheduledAt: true,
                durationMinutes: true,
                locationOrLink: true,
                candidateInstructions: true,
                status: true,
              },
              orderBy: { scheduledAt: 'asc' },
            },
            statusHistory: {
              select: {
                id: true,
                previousStatus: true,
                newStatus: true,
                reason: true,
                createdAt: true,
              },
              orderBy: { createdAt: 'asc' },
            },
            notifications: {
              select: {
                id: true,
                eventType: true,
                subject: true,
                message: true,
                deliveryStatus: true,
                sentAt: true,
                createdAt: true,
              },
              orderBy: { createdAt: 'desc' },
              take: 20,
            },
          },
        },
      },
    });

    if (!record || !record.candidate || record.candidate.deletedAt) {
      return NextResponse.json({ error: 'Tracking link is invalid or not found.' }, { status: 404 });
    }

    if (record.revokedAt) {
      return NextResponse.json({ error: 'This tracking link has been revoked.' }, { status: 403 });
    }

    if (record.expiresAt < new Date()) {
      return NextResponse.json({ error: 'This tracking link has expired.' }, { status: 403 });
    }

    await db.candidateTrackingToken.update({
      where: { id: record.id },
      data: { lastAccessedAt: new Date() },
    });

    const c = record.candidate;
    // Strict candidate-safe DTO: NEVER expose internalHrRemarks, notes, rating, or interviewer feedback
    return NextResponse.json({
      application: {
        referenceNumber: c.referenceNumber,
        fullName: c.fullName,
        position: c.jobOpening?.title || 'General Application',
        department: c.jobOpening?.department?.name || null,
        status: c.status,
        appliedAt: c.appliedAt,
        nextAction: c.nextAction,
        rejectionCategory: c.status === 'Rejected' ? c.rejectionCategory : null,
        rejectionReason: c.status === 'Rejected' ? c.rejectionReason : null,
        rejectedAt: c.status === 'Rejected' ? c.rejectedAt : null,
      },
      interviews: c.interviews,
      timeline: c.statusHistory,
      communications: c.notifications,
    });
  } catch (error) {
    console.error('Candidate tracking error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
