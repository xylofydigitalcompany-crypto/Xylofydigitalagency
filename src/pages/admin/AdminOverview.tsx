import { ArrowUpRight, FolderKanban, Inbox, MessageSquare, Sparkles } from 'lucide-react';
import {
  ConversationRecord,
  InquiryRecord,
  ProjectRecord,
} from '../../firebase/types';

export type AdminTabId =
  | 'overview'
  | 'projects'
  | 'inquiries'
  | 'messages'
  | 'settings'
  | 'notifications'
  | 'account';

interface AdminOverviewProps {
  projects: ProjectRecord[];
  inquiries: InquiryRecord[];
  conversations: ConversationRecord[];
  onNavigateTab: (tab: AdminTabId) => void;
  onOpenConversation: (conversationId: string) => void;
}

export default function AdminOverview({
  projects,
  inquiries,
  conversations,
  onNavigateTab,
  onOpenConversation,
}: AdminOverviewProps) {
  const publishedProjects = projects.filter((p) => p.status === 'published').length;
  const unreadInquiries = inquiries.filter((i) => i.unreadByAdmin && !i.archived).length;
  const activeConversations = conversations.filter((c) => c.status !== 'Resolved').length;
  const unreadMessages = conversations.reduce((acc, c) => acc + (c.unreadByAdminCount || 0), 0);

  // Inquiry breakdown by status
  const statusCounts = [
    { label: 'New', count: inquiries.filter((i) => i.status === 'New').length },
    { label: 'Reviewing', count: inquiries.filter((i) => i.status === 'Reviewing').length },
    { label: 'Replied', count: inquiries.filter((i) => i.status === 'Replied').length },
    { label: 'In Discussion', count: inquiries.filter((i) => i.status === 'In Discussion').length },
    { label: 'Converted', count: inquiries.filter((i) => i.status === 'Converted').length },
    { label: 'Closed', count: inquiries.filter((i) => i.status === 'Closed').length },
  ];
  const maxStatusCount = Math.max(1, ...statusCounts.map((s) => s.count));

  // Top requested service disciplines
  const serviceMap = new Map<string, number>();
  inquiries.forEach((inq) => {
    serviceMap.set(inq.service, (serviceMap.get(inq.service) || 0) + 1);
  });
  const topServices = Array.from(serviceMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxServiceCount = Math.max(1, ...topServices.map((s) => s[1]));

  const recentConversations = conversations.slice(0, 5);
  const recentProjects = [...projects]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  const metrics = [
    {
      label: 'Total Projects',
      value: projects.length,
      detail: `${publishedProjects} live · ${projects.length - publishedProjects} draft`,
      tab: 'projects' as AdminTabId,
      icon: FolderKanban,
    },
    {
      label: 'Total Inquiries',
      value: inquiries.length,
      detail: `${unreadInquiries} unread briefs`,
      tab: 'inquiries' as AdminTabId,
      icon: Inbox,
    },
    {
      label: 'Active Conversations',
      value: activeConversations,
      detail: `${unreadMessages} awaiting studio reply`,
      tab: 'messages' as AdminTabId,
      icon: MessageSquare,
    },
    {
      label: 'Conversion Pipeline',
      value: inquiries.filter((i) => i.status === 'Converted').length,
      detail: `${inquiries.filter((i) => i.important).length} marked priority`,
      tab: 'inquiries' as AdminTabId,
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.label}
              type="button"
              onClick={() => onNavigateTab(m.tab)}
              className="text-left p-5 rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/85 hover:border-[#00C878]/55 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between text-xs text-[#89958E]">
                <span>{m.label}</span>
                <Icon className="w-4 h-4 text-[#00C878]" />
              </div>
              <p className="font-mono-tabular text-3xl font-semibold text-[#E8EEE9] mt-3">
                {m.value}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-[#89958E]">
                <span>{m.detail}</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-[#00C878] transition-opacity" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Analytics Distribution Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inquiry Pipeline Breakdown */}
        <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#E8EEE9]">
                Inquiry Pipeline Status
              </h2>
              <p className="text-xs text-[#89958E] mt-0.5">
                Live distribution across all client submissions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('inquiries')}
              className="text-xs font-medium text-[#00C878] hover:text-[#E8EEE9] cursor-pointer"
            >
              View Inbox
            </button>
          </div>

          <div className="space-y-3.5">
            {statusCounts.map((st) => {
              const pct = Math.round((st.count / maxStatusCount) * 100);
              return (
                <div key={st.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#E8EEE9]">{st.label}</span>
                    <span className="font-mono-tabular text-[#89958E]">{st.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#050706] overflow-hidden border border-[#E8EEE9]/8">
                    <div
                      className="h-full rounded-full bg-[#00C878] transition-all duration-500"
                      style={{ width: `${st.count > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Service Demand Breakdown */}
        <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#E8EEE9]">
                Requested Disciplines
              </h2>
              <p className="text-xs text-[#89958E] mt-0.5">
                Demand across Xylofy service capabilities
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[#00C878]">
              {inquiries.length} total
            </span>
          </div>

          {topServices.length === 0 ? (
            <p className="text-sm text-[#89958E] py-8 text-center">
              Service demand metrics will appear as client inquiries arrive.
            </p>
          ) : (
            <div className="space-y-3.5">
              {topServices.map(([svcName, count]) => {
                const pct = Math.round((count / maxServiceCount) * 100);
                return (
                  <div key={svcName} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-4">
                      <span className="text-[#E8EEE9] truncate">{svcName}</span>
                      <span className="font-mono-tabular text-[#00C878] shrink-0">{count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#050706] overflow-hidden border border-[#E8EEE9]/8">
                      <div
                        className="h-full rounded-full bg-[#34D399] transition-all duration-500"
                        style={{ width: `${Math.max(8, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Client Conversations */}
        <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#E8EEE9]">
              Recent Client Messages
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('messages')}
              className="text-xs font-medium text-[#00C878] hover:text-[#E8EEE9] cursor-pointer"
            >
              Open Workspace
            </button>
          </div>

          {recentConversations.length === 0 ? (
            <p className="text-sm text-[#89958E] py-6">
              No active client threads yet. Submitted contact inquiries automatically open a conversation here.
            </p>
          ) : (
            <div className="divide-y divide-[#E8EEE9]/10 border-y border-[#E8EEE9]/10">
              {recentConversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => onOpenConversation(conv.id)}
                  className="w-full py-3.5 text-left flex items-start justify-between gap-4 hover:bg-[#0B2D20]/30 px-2 rounded transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-[#E8EEE9] truncate">
                        {conv.clientName}
                      </span>
                      <span className="text-[#89958E]">·</span>
                      <span className="font-mono-tabular text-[#00C878]">
                        {conv.inquiryNumber}
                      </span>
                    </div>
                    <p className="text-xs text-[#89958E] truncate mt-1">
                      {conv.lastMessage}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[11px] text-[#89958E] block">
                      {conv.status}
                    </span>
                    {conv.unreadByAdminCount > 0 && (
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#00C878]">
                        {conv.unreadByAdminCount} unread
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Portfolio Updates */}
        <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#E8EEE9]">
              Portfolio Showcase Status
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('projects')}
              className="text-xs font-medium text-[#00C878] hover:text-[#E8EEE9] cursor-pointer"
            >
              Manage Projects
            </button>
          </div>

          {recentProjects.length === 0 ? (
            <p className="text-sm text-[#89958E] py-6">
              No custom projects stored in Firestore yet. Open Projects to add projects or import starter showcase templates.
            </p>
          ) : (
            <div className="divide-y divide-[#E8EEE9]/10 border-y border-[#E8EEE9]/10">
              {recentProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="py-3 flex items-center justify-between gap-4 px-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={proj.coverImage}
                      alt={proj.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-9 rounded object-cover border border-[#E8EEE9]/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#E8EEE9] truncate">
                        {proj.name}
                      </p>
                      <p className="text-xs text-[#89958E] truncate">
                        {proj.category}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-xs">
                    <span
                      className={
                        proj.status === 'published' ? 'text-[#00C878] font-medium' : 'text-[#89958E]'
                      }
                    >
                      {proj.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
