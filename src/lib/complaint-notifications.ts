import { db } from '@/lib/db';
import { sendTransactionalEmail } from '@/lib/email';

export interface ComplaintNotificationInput {
  complaintId: string;
  eventType: string;
  recipientUserId?: string | null;
  recipientEmail?: string | null;
  subject?: string;
  message?: string;
}

export async function notifyComplaintEvent(input: ComplaintNotificationInput) {
  let deliveryStatus = 'SENT';
  let providerResponse = 'Recorded in-app notification';
  let failureReason: string | null = null;
  let channel = 'IN_APP';

  if (input.recipientEmail) {
    channel = 'EMAIL';
    const res = await sendTransactionalEmail({
      to: input.recipientEmail,
      subject: input.subject || `FactoryOS Complaint Update (${input.eventType})`,
      html: `<p>${input.message || `Complaint event: ${input.eventType}`}</p>`,
      text: input.message || `Complaint event: ${input.eventType}`,
    });
    deliveryStatus = res.sent ? 'SENT' : 'FAILED';
    providerResponse = res.provider;
    failureReason = res.error || null;
  }

  return db.complaintNotification.create({
    data: {
      complaintId: input.complaintId,
      recipientUserId: input.recipientUserId || null,
      recipientEmail: input.recipientEmail || null,
      eventType: input.eventType,
      channel,
      deliveryStatus,
      providerResponse,
      failureReason,
    },
  });
}
