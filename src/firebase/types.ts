export type AdminRole = 'super_admin' | 'admin' | 'editor';

export interface AdminProfile {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  permissions: string[];
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  category: string;
  websiteUrl: string;
  coverImage: string;
  screenshots: string[];
  videoPreviewUrl?: string;
  technologies: string[];
  featured: boolean;
  status: 'published' | 'draft';
  displayOrder: number;
  architectureNotes: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  isStudioConcept?: boolean;
}

export interface SocialLinkItem {
  id: string;
  label: string;
  value: string;
  href: string;
  enabled: boolean;
}

export interface SiteContactSettings {
  email: string;
  whatsapp: string;
  phone: string;
  officeAddress: string;
  linkedinUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  socialLinks: SocialLinkItem[];
  updatedAt: string;
}

export type InquiryStatus =
  | 'New'
  | 'Reviewing'
  | 'Replied'
  | 'In Discussion'
  | 'Converted'
  | 'Closed';

export interface InquiryRecord {
  id: string;
  inquiryNumber: string;
  clientName: string;
  clientEmail: string;
  company: string;
  service: string;
  budget: string;
  description: string;
  status: InquiryStatus;
  important: boolean;
  archived: boolean;
  unreadByAdmin: boolean;
  assignedAdmin?: string;
  conversationId: string;
  createdAt: string;
  updatedAt: string;
}

export type ConversationStatus =
  | 'Open'
  | 'Awaiting Client'
  | 'Awaiting Studio'
  | 'Resolved';

export interface ConversationRecord {
  id: string;
  inquiryId: string;
  inquiryNumber: string;
  clientName: string;
  clientEmail: string;
  clientUid?: string | null;
  service: string;
  status: ConversationStatus;
  lastMessage: string;
  lastSenderRole: 'client' | 'admin';
  unreadByAdminCount: number;
  unreadByClientCount: number;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface MessageAttachment {
  name: string;
  url: string;
  contentType: string;
  size: number;
}

export interface MessageRecord {
  id: string;
  senderId: string;
  senderRole: 'client' | 'admin';
  senderName: string;
  text: string;
  attachments: MessageAttachment[];
  readByAdmin: boolean;
  readByClient: boolean;
  createdAt: string;
}

export type NotificationType =
  | 'new_inquiry'
  | 'client_message'
  | 'client_reply'
  | 'project_update';

export interface NotificationRecord {
  id: string;
  type: NotificationType;
  title: string;
  summary: string;
  relatedCollection?: string;
  relatedId?: string;
  conversationId?: string;
  read: boolean;
  createdAt: string;
}
