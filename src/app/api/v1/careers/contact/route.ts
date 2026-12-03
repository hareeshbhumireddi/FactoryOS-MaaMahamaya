import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkSlidingRateLimit, getClientIpKey } from '@/lib/rate-limit';

const ALLOWED_ENQUIRY_TYPES = new Set([
  'Product enquiry',
  'Dealer/distributor enquiry',
  'Business enquiry',
  'Supplier enquiry',
  'Careers',
  'General enquiry',
]);

export async function POST(req: NextRequest) {
  try {
    const clientKey = getClientIpKey(req.headers);
    const rate = checkSlidingRateLimit(`public-contact:${clientKey}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many enquiries submitted. Please retry shortly.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
      );
    }

    const body = await req.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const companyName = String(body.company || '').trim();
    const enquiryType = String(body.enquiryType || 'General enquiry').trim();
    const message = String(body.message || '').trim();

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email, and message are required.' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
    }
    if (!ALLOWED_ENQUIRY_TYPES.has(enquiryType)) {
      return NextResponse.json({ error: 'Invalid enquiry type.' }, { status: 400 });
    }

    const company = await db.company.findFirst({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' }, select: { id: true } });
    if (company) {
      const ref = `MMIL-ENQ-${randomUUID().slice(0, 6).toUpperCase()}`;
      await db.operationalAlert.create({
        data: {
          companyId: company.id,
          alertNumber: `ALT-ENQ-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 4).toUpperCase()}`,
          category: 'PUBLIC_ENQUIRY',
          severity: 'LOW',
          title: `${enquiryType}: ${name}${companyName ? ` (${companyName})` : ''}`,
          description: `Ref: ${ref} | Phone: ${phone || 'N/A'} | Message: ${message.slice(0, 300)}`,
          entityType: 'ContactEnquiry',
          entityId: ref,
          assignedRole: enquiryType === 'Careers' ? 'HR Admin' : 'Company Admin',
        },
      }).catch(() => {});

      await db.auditLog.create({
        data: {
          companyId: company.id,
          action: 'PUBLIC_CONTACT_ENQUIRY',
          entity: 'ContactEnquiry',
          entityId: ref,
          details: `Received ${enquiryType} (${ref})`,
        },
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      message: 'Thank you for contacting Maa Mahamaya Industries Limited. Our team will respond shortly.',
    });
  } catch (error) {
    console.error('Public contact POST error:', error);
    return NextResponse.json({ error: 'Failed to submit enquiry.' }, { status: 500 });
  }
}
