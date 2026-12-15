/**
 * Firebase Cloud Functions for XYLOFY Digital Agency.
 * Deploy with: firebase deploy --only functions
 *
 * Responsibilities:
 * - Sync Firebase Auth custom claims (`admin: true`) when /admins/{uid} is written.
 * - Optional webhook notifications via configured NOTIFY_WEBHOOK_URL secret.
 */
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

initializeApp();

export const syncAdminClaims = onDocumentWritten('admins/{adminUid}', async (event) => {
  const adminUid = event.params.adminUid;
  const afterData = event.data?.after?.data();
  const isAuthorized = Boolean(
    afterData && (afterData.role === 'admin' || afterData.role === 'super_admin')
  );

  try {
    await getAuth().setCustomUserClaims(
      adminUid,
      isAuthorized ? { admin: true, role: afterData?.role } : {}
    );
  } catch (err) {
    console.error('Failed to sync custom claims for', adminUid, err);
  }
});

export const onInquiryCreated = onDocumentCreated('inquiries/{inquiryId}', async (event) => {
  const data = event.data?.data();
  if (!data) return;

  const webhookUrl = process.env.NOTIFY_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'new_inquiry',
        inquiryId: event.params.inquiryId,
        inquiryNumber: data.inquiryNumber,
        clientName: data.clientName,
        service: data.service,
        receivedAt: new Date().toISOString(),
      }),
    });
  } catch (err) {
    console.warn('Notification webhook skipped:', err);
  }
});
