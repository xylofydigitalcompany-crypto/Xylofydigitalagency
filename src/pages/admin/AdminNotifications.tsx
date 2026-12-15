import { useState } from 'react';
import { Bell, Check, CheckCheck, MessageSquare, Inbox, FolderKanban } from 'lucide-react';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../../firebase/services';
import { NotificationRecord } from '../../firebase/types';

interface AdminNotificationsProps {
  notifications: NotificationRecord[];
  onOpenInquiryTab: () => void;
  onOpenConversation: (conversationId: string) => void;
  onOpenProjectsTab: () => void;
}

export default function AdminNotifications({
  notifications,
  onOpenInquiryTab,
  onOpenConversation,
  onOpenProjectsTab,
}: AdminNotificationsProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
  const shown =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const handleClickNotification = async (n: NotificationRecord) => {
    if (!n.read) {
      await markNotificationRead(n.id, true);
    }
    if (n.conversationId) {
      onOpenConversation(n.conversationId);
    } else if (n.relatedCollection === 'inquiries') {
      onOpenInquiryTab();
    } else if (n.relatedCollection === 'projects') {
      onOpenProjectsTab();
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#E8EEE9]">
            Studio Notifications
          </h2>
          <p className="text-xs text-[#89958E] mt-1">
            Real-time alerts for new client inquiries, incoming replies, and portfolio updates.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-md border border-[#E8EEE9]/15 bg-[#050706] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded cursor-pointer ${
                filter === 'all' ? 'bg-[#00C878] text-[#050706] font-semibold' : 'text-[#89958E]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 rounded cursor-pointer ${
                filter === 'unread' ? 'bg-[#00C878] text-[#050706] font-semibold' : 'text-[#89958E]'
              }`}
            >
              Unread ({unreadIds.length})
            </button>
          </div>

          {unreadIds.length > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead(unreadIds)}
              className="px-3.5 py-2 rounded-md border border-[#00C878]/50 text-[#00C878] hover:bg-[#0B2D20]/60 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-[#E8EEE9]/10 rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/85 overflow-hidden">
        {shown.length === 0 ? (
          <div className="p-12 text-center space-y-2 text-sm text-[#89958E]">
            <Bell className="w-6 h-6 text-[#00C878] mx-auto opacity-70" />
            <p>
              {filter === 'unread'
                ? 'All caught up — zero unread notifications.'
                : 'No studio notifications recorded yet.'}
            </p>
          </div>
        ) : (
          shown.map((n) => {
            const Icon =
              n.type === 'new_inquiry'
                ? Inbox
                : n.type === 'project_update'
                  ? FolderKanban
                  : MessageSquare;
            return (
              <div
                key={n.id}
                onClick={() => handleClickNotification(n)}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                  !n.read ? 'bg-[#0B2D20]/45 hover:bg-[#0B2D20]/65' : 'hover:bg-[#0B2D20]/20'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="p-2 rounded-lg border border-[#E8EEE9]/12 bg-[#050706] text-[#00C878] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-[#E8EEE9]">{n.title}</span>
                      {!n.read && (
                        <span className="text-[#00C878] font-mono-tabular text-[11px]">
                          NEW
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#89958E] mt-1">{n.summary}</p>
                    <p className="font-mono-tabular text-[11px] text-[#89958E]/80 mt-1.5">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                {!n.read && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      markNotificationRead(n.id, true);
                    }}
                    aria-label="Mark notification read"
                    className="p-2 rounded border border-[#E8EEE9]/15 text-[#89958E] hover:text-[#00C878] cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
