import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import {
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { User } from 'firebase/auth';
import { auth, db, PRIMARY_ADMIN_EMAIL, storage } from './config';
import { handleFirestoreError, OperationType } from './errors';
import {
  AdminProfile,
  ConversationRecord,
  ConversationStatus,
  InquiryRecord,
  InquiryStatus,
  MessageAttachment,
  MessageRecord,
  NotificationRecord,
  NotificationType,
  ProjectRecord,
  SiteContactSettings,
} from './types';
import { SITE_CONFIG } from '../data/siteConfig';
import { PORTFOLIO_PROJECTS } from '../data/projects';

function clampText(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

export function isValidSafeUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeHref(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  if (
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  ) {
    return trimmed;
  }
  return '#';
}

export const DEFAULT_CONTACT_SETTINGS: SiteContactSettings = {
  email: 'xylofydigitalcompany@gmail.com',
  whatsapp: '+1 (555) 014-8920',
  phone: '+1 (555) 014-8920',
  officeAddress: 'San Francisco · London · Remote Worldwide',
  linkedinUrl: 'https://www.linkedin.com',
  instagramUrl: 'https://www.instagram.com',
  facebookUrl: 'https://www.facebook.com',
  socialLinks: [
    {
      id: 'behance',
      label: 'X / Behance',
      value: 'Studio Showcase',
      href: 'https://www.behance.net',
      enabled: true,
    },
  ],
  updatedAt: new Date(0).toISOString(),
};

// -------------------- ADMIN VERIFICATION --------------------

export async function verifyAdminAccess(user: User): Promise<AdminProfile | null> {
  if (!user) return null;

  try {
    const tokenResult = await user.getIdTokenResult();
    const hasAdminClaim = tokenResult.claims?.admin === true;
    const isBootstrapOwner =
      user.emailVerified &&
      user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();

    const adminRef = doc(db, 'admins', user.uid);
    const snap = await getDoc(adminRef);

    if (snap.exists()) {
      return snap.data() as AdminProfile;
    }

    if (hasAdminClaim || isBootstrapOwner) {
      const profile: AdminProfile = {
        uid: user.uid,
        email: user.email || PRIMARY_ADMIN_EMAIL,
        displayName: user.displayName || 'Xylofy Studio Director',
        role: 'super_admin',
        permissions: ['projects', 'inquiries', 'messages', 'settings', 'admins'],
        createdAt: new Date().toISOString(),
      };
      await setDoc(adminRef, profile);
      return profile;
    }

    return null;
  } catch (err) {
    console.warn('Admin verification check failed:', err);
    return null;
  }
}

export async function listAdmins(): Promise<AdminProfile[]> {
  try {
    const q = query(collection(db, 'admins'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admins');
  }
}

// -------------------- STORAGE UPLOADS --------------------

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const ALLOWED_ATTACHMENT_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  'application/pdf',
  'text/plain',
];

export function uploadProjectMedia(
  projectId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const isVideo = file.type === 'video/mp4' || file.type === 'video/webm';
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
  if (!isImage && !isVideo) {
    return Promise.reject(new Error('Only JPG, PNG, WebP, GIF, AVIF images or MP4/WebM videos are allowed.'));
  }
  if (file.size > 15 * 1024 * 1024) {
    return Promise.reject(new Error('File size must be under 15 MB.'));
  }

  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `projects/${projectId}/${safeName}`);
  const task = uploadBytesResumable(storageRef, file, { contentType: file.type });

  return new Promise((resolve, reject) => {
    task.on(
      'state_changed',
      (snap) => {
        const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
        onProgress?.(pct);
      },
      (err) => reject(err),
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve(url);
      }
    );
  });
}

export function uploadConversationAttachment(
  conversationId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<MessageAttachment> {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
    return Promise.reject(new Error('Allowed attachments: Images, PDF, or plain text files.'));
  }
  if (file.size > 5 * 1024 * 1024) {
    return Promise.reject(new Error('Attachment size must be under 5 MB.'));
  }

  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, `conversations/${conversationId}/${safeName}`);
  const task = uploadBytesResumable(storageRef, file, { contentType: file.type });

  return new Promise((resolve, reject) => {
    task.on(
      'state_changed',
      (snap) => {
        const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
        onProgress?.(pct);
      },
      (err) => reject(err),
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve({
          name: clampText(file.name, 120),
          url,
          contentType: file.type,
          size: file.size,
        });
      }
    );
  });
}

// -------------------- PROJECTS (CMS + PUBLIC 3D GALLERY) --------------------

export function subscribePublishedProjects(
  onData: (projects: ProjectRecord[], meta: { fromFirestore: boolean; empty: boolean }) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const orderedQuery = query(
    collection(db, 'projects'),
    where('status', '==', 'published'),
    orderBy('displayOrder', 'asc'),
    limit(40)
  );

  let fallbackUnsub: Unsubscribe | null = null;

  const mainUnsub = onSnapshot(
    orderedQuery,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ProjectRecord, 'id'>),
      }));
      onData(items, { fromFirestore: true, empty: items.length === 0 });
    },
    (err) => {
      console.warn('Ordered projects query failed, trying unordered fallback:', err.message);
      const fallbackQuery = query(
        collection(db, 'projects'),
        where('status', '==', 'published'),
        limit(40)
      );
      fallbackUnsub = onSnapshot(
        fallbackQuery,
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectRecord, 'id'>) }))
            .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
          onData(items, { fromFirestore: true, empty: items.length === 0 });
        },
        (fallbackErr) => {
          console.warn('Published projects listener fallback:', fallbackErr.message);
          onError?.(fallbackErr);
        }
      );
    }
  );

  return () => {
    mainUnsub();
    fallbackUnsub?.();
  };
}

export function subscribeAllProjectsAdmin(
  onData: (projects: ProjectRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'projects'), orderBy('displayOrder', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectRecord, 'id'>) }));
      onData(items);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, 'projects');
    }
  );
}

export async function saveProject(
  input: Omit<ProjectRecord, 'createdAt' | 'updatedAt'> & { createdAt?: string }
): Promise<string> {
  const safeId = input.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128) || `proj-${Date.now()}`;
  const now = new Date().toISOString();

  const payload = {
    id: safeId,
    name: clampText(input.name, 140),
    description: clampText(input.description, 2000),
    category: clampText(input.category, 120),
    websiteUrl: clampText(input.websiteUrl, 500),
    coverImage: clampText(input.coverImage, 800),
    screenshots: (input.screenshots || []).map((s) => clampText(s, 800)).filter(Boolean).slice(0, 12),
    videoPreviewUrl: clampText(input.videoPreviewUrl || '', 500),
    technologies: (input.technologies || []).map((t) => clampText(t, 60)).filter(Boolean).slice(0, 20),
    featured: Boolean(input.featured),
    status: input.status === 'published' ? 'published' : 'draft',
    displayOrder: Math.max(0, Math.min(10000, Number(input.displayOrder) || 0)),
    architectureNotes: clampText(input.architectureNotes || '', 500),
    createdAt: input.createdAt || now,
    updatedAt: now,
    createdBy: auth.currentUser?.uid || 'admin',
  };

  try {
    await setDoc(doc(db, 'projects', safeId), payload);
    // Log project notification in admin center
    const notifId = `notif-proj-${Date.now()}`;
    await setDoc(doc(db, 'notifications', notifId), {
      type: 'project_update' as NotificationType,
      title: input.createdAt ? `Project updated: ${payload.name}` : `New project added: ${payload.name}`,
      summary: `${payload.category} · Status: ${payload.status}`,
      relatedCollection: 'projects',
      relatedId: safeId,
      read: false,
      createdAt: now,
    });
    return safeId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${safeId}`);
  }
}

export async function updateProjectStatus(
  projectId: string,
  status: 'published' | 'draft'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      status,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function reorderProjects(orderedIds: string[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    orderedIds.forEach((id, idx) => {
      batch.update(doc(db, 'projects', id), {
        displayOrder: idx,
        updatedAt: now,
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'projects');
  }
}

export async function deleteProject(projectId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

export async function importStarterShowcaseTemplates(): Promise<number> {
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  PORTFOLIO_PROJECTS.forEach((p, idx) => {
    const safeId = p.id.replace(/[^a-zA-Z0-9_-]/g, '-');
    batch.set(doc(db, 'projects', safeId), {
      id: safeId,
      name: p.name,
      description: p.description,
      category: p.category,
      websiteUrl: p.websiteUrl || '',
      coverImage: p.coverImage,
      screenshots: p.screenshots,
      videoPreviewUrl: p.videoPreviewUrl || '',
      technologies: p.technologies,
      featured: p.featured,
      status: 'published',
      displayOrder: idx,
      architectureNotes: p.architectureNotes,
      createdAt: now,
      updatedAt: now,
      createdBy: auth.currentUser?.uid || 'admin',
    });
  });
  try {
    await batch.commit();
    return PORTFOLIO_PROJECTS.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'projects');
  }
}

// -------------------- CONTACT SETTINGS --------------------

export function subscribeContactSettings(
  onData: (settings: SiteContactSettings) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'siteSettings', 'contact'),
    (snap) => {
      if (snap.exists()) {
        onData({ ...DEFAULT_CONTACT_SETTINGS, ...(snap.data() as Partial<SiteContactSettings>) });
      } else {
        onData(DEFAULT_CONTACT_SETTINGS);
      }
    },
    () => {
      onData(DEFAULT_CONTACT_SETTINGS);
    }
  );
}

export async function saveContactSettings(settings: SiteContactSettings): Promise<void> {
  const payload: SiteContactSettings = {
    email: clampText(settings.email, 180) || SITE_CONFIG.contact.channels[0].value,
    whatsapp: clampText(settings.whatsapp, 60),
    phone: clampText(settings.phone, 60),
    officeAddress: clampText(settings.officeAddress, 240),
    linkedinUrl: clampText(settings.linkedinUrl, 500),
    instagramUrl: clampText(settings.instagramUrl, 500),
    facebookUrl: clampText(settings.facebookUrl, 500),
    socialLinks: (settings.socialLinks || []).slice(0, 16).map((l) => ({
      id: clampText(l.id, 60) || `link-${Date.now()}`,
      label: clampText(l.label, 60),
      value: clampText(l.value, 140),
      href: clampText(l.href, 500),
      enabled: Boolean(l.enabled),
    })),
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'siteSettings', 'contact'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteSettings/contact');
  }
}

// -------------------- INQUIRIES & CONVERSATION BOOTSTRAP --------------------

export interface InquirySubmissionInput {
  name: string;
  email: string;
  company: string;
  service: string;
  budget: string;
  description: string;
}

export async function submitPublicInquiry(input: InquirySubmissionInput): Promise<{
  inquiryId: string;
  conversationId: string;
  referenceId: string;
}> {
  const now = new Date().toISOString();
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const referenceId = `XYL-${stamp}-${rand}`;
  const inquiryId = `inq-${Date.now()}-${rand.toLowerCase()}`;
  const conversationId = `conv-${Date.now()}-${rand.toLowerCase()}`;
  const openingMsgId = `msg-${Date.now()}`;

  const clientName = clampText(input.name, 120);
  const clientEmail = clampText(input.email, 180).toLowerCase();
  const company = clampText(input.company, 140) || 'Not specified';
  const service = clampText(input.service, 140);
  const budget = clampText(input.budget, 80) || 'Flexible / To be discussed';
  const description = clampText(input.description, 3000);
  const currentUid = auth.currentUser?.uid || null;

  const batch = writeBatch(db);

  batch.set(doc(db, 'inquiries', inquiryId), {
    inquiryNumber: referenceId,
    clientName,
    clientEmail,
    company,
    service,
    budget,
    description,
    status: 'New' as InquiryStatus,
    important: false,
    archived: false,
    unreadByAdmin: true,
    assignedAdmin: '',
    conversationId,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'conversations', conversationId), {
    inquiryId,
    inquiryNumber: referenceId,
    clientName,
    clientEmail,
    clientUid: currentUid,
    service,
    status: 'Open' as ConversationStatus,
    lastMessage: description.slice(0, 480),
    lastSenderRole: 'client',
    unreadByAdminCount: 1,
    unreadByClientCount: 0,
    lastMessageAt: now,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'conversations', conversationId, 'messages', openingMsgId), {
    senderId: currentUid || 'visitor',
    senderRole: 'client',
    senderName: clientName,
    text: `Project Brief (${service}${budget ? ` · ${budget}` : ''}):\n\n${description}`,
    attachments: [],
    readByAdmin: false,
    readByClient: true,
    createdAt: now,
  });

  batch.set(doc(db, 'notifications', `notif-${Date.now()}`), {
    type: 'new_inquiry' as NotificationType,
    title: `New inquiry from ${clientName}`,
    summary: `${service} · ${company}`,
    relatedCollection: 'inquiries',
    relatedId: inquiryId,
    conversationId,
    read: false,
    createdAt: now,
  });

  try {
    await batch.commit();
    return { inquiryId, conversationId, referenceId };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `inquiries/${inquiryId}`);
  }
}

export function subscribeInquiriesAdmin(
  onData: (inquiries: InquiryRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InquiryRecord, 'id'>) }));
      onData(items);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, 'inquiries');
    }
  );
}

export async function updateInquiryAdmin(
  inquiryId: string,
  updates: Partial<Pick<InquiryRecord, 'status' | 'important' | 'archived' | 'unreadByAdmin' | 'assignedAdmin'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'inquiries', inquiryId), {
      ...updates,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inquiries/${inquiryId}`);
  }
}

export async function deleteInquiryAdmin(inquiryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'inquiries', inquiryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inquiries/${inquiryId}`);
  }
}

// -------------------- CONVERSATIONS & REAL-TIME MESSAGES --------------------

export function subscribeAllConversationsAdmin(
  onData: (conversations: ConversationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'conversations'), orderBy('updatedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationRecord, 'id'>) }));
      onData(items);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, 'conversations');
    }
  );
}

export function subscribeClientConversations(
  clientEmail: string,
  onData: (conversations: ConversationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const normalized = clientEmail.trim().toLowerCase();
  const q = query(
    collection(db, 'conversations'),
    where('clientEmail', '==', normalized),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationRecord, 'id'>) }));
      onData(items);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, 'conversations');
    }
  );
}

export function subscribeConversationMessages(
  conversationId: string,
  onData: (messages: MessageRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MessageRecord, 'id'>) }));
      onData(items);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, `conversations/${conversationId}/messages`);
    }
  );
}

export async function sendConversationMessage(params: {
  conversationId: string;
  senderRole: 'admin' | 'client';
  senderName: string;
  text: string;
  attachments?: MessageAttachment[];
  clientUid?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required to send messages.');

  const now = new Date().toISOString();
  const cleanText = clampText(params.text, 4000);
  const attachments = (params.attachments || []).slice(0, 5);
  if (!cleanText && attachments.length === 0) return;

  const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const batch = writeBatch(db);

  batch.set(doc(db, 'conversations', params.conversationId, 'messages', msgId), {
    senderId: uid,
    senderRole: params.senderRole,
    senderName: clampText(params.senderName, 120) || (params.senderRole === 'admin' ? 'Xylofy Studio' : 'Client'),
    text: cleanText || (attachments.length ? `Shared ${attachments.length} attachment(s)` : ''),
    attachments,
    readByAdmin: params.senderRole === 'admin',
    readByClient: params.senderRole === 'client',
    createdAt: now,
  });

  const convUpdates: Record<string, unknown> = {
    lastMessage: (cleanText || `Attachment: ${attachments[0]?.name || 'File'}`).slice(0, 480),
    lastSenderRole: params.senderRole,
    lastMessageAt: now,
    updatedAt: now,
    status: params.senderRole === 'admin' ? 'Awaiting Client' : 'Awaiting Studio',
  };

  if (params.senderRole === 'admin') {
    convUpdates.unreadByClientCount = increment(1);
    convUpdates.unreadByAdminCount = 0;
  } else {
    convUpdates.unreadByAdminCount = increment(1);
    convUpdates.unreadByClientCount = 0;
    if (params.clientUid) {
      convUpdates.clientUid = params.clientUid;
    }
  }

  batch.update(doc(db, 'conversations', params.conversationId), convUpdates);

  if (params.senderRole === 'client') {
    batch.set(doc(db, 'notifications', `notif-${Date.now()}`), {
      type: 'client_reply' as NotificationType,
      title: `Reply from ${clampText(params.senderName, 80) || 'Client'}`,
      summary: (cleanText || 'Attachment shared').slice(0, 180),
      relatedCollection: 'conversations',
      relatedId: params.conversationId,
      conversationId: params.conversationId,
      read: false,
      createdAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${params.conversationId}/messages`);
  }
}

export async function markConversationRead(
  conversationId: string,
  viewerRole: 'admin' | 'client',
  unreadMessages: MessageRecord[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    if (viewerRole === 'admin') {
      batch.update(doc(db, 'conversations', conversationId), {
        unreadByAdminCount: 0,
      });
      unreadMessages
        .filter((m) => !m.readByAdmin && m.senderRole === 'client')
        .slice(0, 50)
        .forEach((m) => {
          batch.update(doc(db, 'conversations', conversationId, 'messages', m.id), {
            readByAdmin: true,
          });
        });
    } else {
      batch.update(doc(db, 'conversations', conversationId), {
        unreadByClientCount: 0,
      });
      unreadMessages
        .filter((m) => !m.readByClient && m.senderRole === 'admin')
        .slice(0, 50)
        .forEach((m) => {
          batch.update(doc(db, 'conversations', conversationId, 'messages', m.id), {
            readByClient: true,
          });
        });
    }
    await batch.commit();
  } catch {
    // Silent best-effort read receipt update
  }
}

export async function updateConversationStatusAdmin(
  conversationId: string,
  status: ConversationStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      status,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversationId}`);
  }
}

// -------------------- NOTIFICATIONS --------------------

export function subscribeNotificationsAdmin(
  onData: (notifications: NotificationRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }));
      onData(items);
    },
    (err) => {
      onError?.(err);
      handleFirestoreError(err, OperationType.LIST, 'notifications');
    }
  );
}

export async function markNotificationRead(notificationId: string, read = true): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(ids: string[]): Promise<void> {
  if (!ids.length) return;
  try {
    const batch = writeBatch(db);
    ids.slice(0, 100).forEach((id) => {
      batch.update(doc(db, 'notifications', id), { read: true });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}
