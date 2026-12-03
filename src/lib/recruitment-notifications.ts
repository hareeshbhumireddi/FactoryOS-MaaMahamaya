import crypto from 'node:crypto';
import { db } from '@/lib/db';
import { sendTransactionalEmail } from '@/lib/email';
export { RECRUITMENT_STAGES, REJECTION_CATEGORIES } from './recruitment-constants';

export type RecruitmentEventType =
  | 'APPLICATION_RECEIVED'
  | 'SHORTLISTED'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_RESCHEDULED'
  | 'INTERVIEW_CANCELLED'
  | 'SELECTED'
  | 'ON_HOLD'
  | 'REJECTED'
  | 'OFFER_SENT'
  | 'OFFER_ACCEPTED'
  | 'OFFER_DECLINED'
  | 'HIRED';

export async function issueCandidateTrackingToken(
  companyId: string,
  candidateId: string,
): Promise<{ rawToken: string; trackingPath: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days

  await db.candidateTrackingToken.create({
    data: {
      companyId,
      candidateId,
      tokenHash,
      expiresAt,
    },
  });

  return {
    rawToken,
    trackingPath: `/careers/track?token=${rawToken}`,
    expiresAt,
  };
}

interface NotificationTemplateInput {
  eventType: RecruitmentEventType;
  candidateName: string;
  jobTitle: string;
  trackingUrl?: string;
  interviewTitle?: string;
  scheduledAt?: string;
  locationOrLink?: string;
  instructions?: string;
  rejectionReason?: string;
  reason?: string;
}

function buildTemplate(input: NotificationTemplateInput): { subject: string; message: string } {
  const {
    eventType,
    candidateName,
    jobTitle,
    trackingUrl,
    interviewTitle,
    scheduledAt,
    locationOrLink,
    instructions,
    rejectionReason,
    reason,
  } = input;

  const trackLine = trackingUrl ? `\n\nTrack your application status anytime: ${trackingUrl}` : '';

  switch (eventType) {
    case 'APPLICATION_RECEIVED':
      return {
        subject: `Application Received — ${jobTitle} | Maa Mahamaya Industries Limited`,
        message: `Dear ${candidateName},\n\nThank you for applying for the ${jobTitle} position at Maa Mahamaya Industries Limited (Mangal TMT). Our HR team has received your application and will review your profile shortly.${trackLine}`,
      };
    case 'SHORTLISTED':
      return {
        subject: `Application Shortlisted — ${jobTitle}`,
        message: `Dear ${candidateName},\n\nGood news! Your application for ${jobTitle} has been shortlisted by our recruitment team. We will contact you shortly with next steps.${trackLine}`,
      };
    case 'INTERVIEW_SCHEDULED':
      return {
        subject: `Interview Scheduled — ${interviewTitle || jobTitle}`,
        message: `Dear ${candidateName},\n\nYour interview (${interviewTitle || 'Round 1'}) for ${jobTitle} has been scheduled.\nDate & Time: ${scheduledAt || 'To be confirmed'}\nLocation / Link: ${locationOrLink || 'Plant Office'}${instructions ? `\nInstructions: ${instructions}` : ''}${trackLine}`,
      };
    case 'INTERVIEW_RESCHEDULED':
      return {
        subject: `Interview Rescheduled — ${interviewTitle || jobTitle}`,
        message: `Dear ${candidateName},\n\nYour interview (${interviewTitle || 'Round'}) for ${jobTitle} has been rescheduled.\nNew Date & Time: ${scheduledAt || 'To be confirmed'}\nLocation / Link: ${locationOrLink || 'Plant Office'}${reason ? `\nNote: ${reason}` : ''}${trackLine}`,
      };
    case 'INTERVIEW_CANCELLED':
      return {
        subject: `Interview Update — ${interviewTitle || jobTitle}`,
        message: `Dear ${candidateName},\n\nYour scheduled interview (${interviewTitle || 'Round'}) for ${jobTitle} has been cancelled.${reason ? ` Reason: ${reason}` : ''} Our HR team will update you on next steps.${trackLine}`,
      };
    case 'SELECTED':
      return {
        subject: `Selection Update — ${jobTitle}`,
        message: `Dear ${candidateName},\n\nCongratulations! You have been selected for the ${jobTitle} role at Maa Mahamaya Industries Limited. Our HR team will share offer details with you shortly.${trackLine}`,
      };
    case 'ON_HOLD':
      return {
        subject: `Application Status Update (On Hold) — ${jobTitle}`,
        message: `Dear ${candidateName},\n\nYour application for ${jobTitle} is currently on hold while we finalize staffing reviews.${reason ? ` Note: ${reason}` : ''}${trackLine}`,
      };
    case 'REJECTED':
      return {
        subject: `Application Decision — ${jobTitle}`,
        message: `Dear ${candidateName},\n\nThank you for your interest in the ${jobTitle} position at Maa Mahamaya Industries Limited.\n\nAfter careful consideration, we will not be moving forward with your application at this time.\nReason: ${rejectionReason || 'Position requirements did not align at this stage.'}\n\nWe appreciate your time and wish you every success in your career.${trackLine}`,
      };
    case 'OFFER_SENT':
      return {
        subject: `Offer Letter Sent — ${jobTitle}`,
        message: `Dear ${candidateName},\n\nWe are pleased to inform you that an official offer for ${jobTitle} has been issued. Please review the offer details and respond to our HR team.${trackLine}`,
      };
    case 'OFFER_ACCEPTED':
      return {
        subject: `Offer Accepted — Welcome to Maa Mahamaya Industries Limited`,
        message: `Dear ${candidateName},\n\nThank you for accepting our offer for ${jobTitle}. Our HR team is initiating your onboarding process.${trackLine}`,
      };
    case 'OFFER_DECLINED':
      return {
        subject: `Offer Response Recorded — ${jobTitle}`,
        message: `Dear ${candidateName},\n\nWe have recorded your decision to decline the offer for ${jobTitle}. Thank you for your time with Maa Mahamaya Industries Limited.${trackLine}`,
      };
    case 'HIRED':
      return {
        subject: `Welcome Aboard — ${jobTitle}`,
        message: `Dear ${candidateName},\n\nYour hiring status for ${jobTitle} is confirmed. Our HR team will share your employee onboarding activation link separately.${trackLine}`,
      };
  }
}

export async function dispatchCandidateNotification(params: {
  companyId: string;
  candidateId: string;
  recipient: string;
  eventType: RecruitmentEventType;
  candidateName: string;
  jobTitle: string;
  trackingUrl?: string;
  interviewTitle?: string;
  scheduledAt?: string;
  locationOrLink?: string;
  instructions?: string;
  rejectionReason?: string;
  reason?: string;
  channel?: 'email' | 'whatsapp' | 'sms';
  idempotencyKey?: string;
}) {
  const channel = params.channel || 'email';

  if (params.idempotencyKey) {
    const existing = await db.candidateNotification.findUnique({
      where: { idempotencyKey: params.idempotencyKey },
    });
    if (existing) {
      return existing;
    }
  }

  const { subject, message } = buildTemplate(params);

  let provider = 'none';
  let deliveryStatus = 'unconfigured';
  let sentAt: Date | null = null;
  let failureReason: string | null = null;
  let retryCount = 0;

  if (channel === 'email') {
    const res = await sendTransactionalEmail({
      to: params.recipient,
      subject,
      text: message,
      html: `<div style="font-family:sans-serif;white-space:pre-line;line-height:1.6">${message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`,
    });
    provider = res.provider;
    if (res.sent) {
      deliveryStatus = 'sent';
      sentAt = new Date();
    } else if (!res.configured) {
      deliveryStatus = 'unconfigured';
      failureReason = res.error || 'Email provider not configured.';
    } else {
      deliveryStatus = 'failed';
      failureReason = res.error || 'Email delivery failed.';
      retryCount = 1;
    }
  } else {
    provider = 'unconfigured';
    deliveryStatus = 'unconfigured';
    failureReason = `${channel.toUpperCase()} provider is not configured.`;
  }

  return db.candidateNotification.create({
    data: {
      companyId: params.companyId,
      candidateId: params.candidateId,
      eventType: params.eventType,
      channel,
      recipient: params.recipient,
      subject,
      message,
      provider,
      deliveryStatus,
      sentAt,
      failureReason,
      retryCount,
      ...(params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : {}),
    },
  });
}
