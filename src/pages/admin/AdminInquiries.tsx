import { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  MailOpen,
  MessageSquare,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { SERVICES } from '../../data/services';
import {
  deleteInquiryAdmin,
  updateInquiryAdmin,
} from '../../firebase/services';
import { InquiryRecord, InquiryStatus } from '../../firebase/types';

interface AdminInquiriesProps {
  inquiries: InquiryRecord[];
  onOpenConversation: (conversationId: string) => void;
}

const INQUIRY_STATUSES: InquiryStatus[] = [
  'New',
  'Reviewing',
  'Replied',
  'In Discussion',
  'Converted',
  'Closed',
];

export default function AdminInquiries({
  inquiries,
  onOpenConversation,
}: AdminInquiriesProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [serviceFilter, setServiceFilter] = useState<string>('All');
  const [showArchived, setShowArchived] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [onlyImportant, setOnlyImportant] = useState(false);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InquiryRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries
      .filter((inq) => {
        if (!showArchived && inq.archived) return false;
        if (onlyUnread && !inq.unreadByAdmin) return false;
        if (onlyImportant && !inq.important) return false;
        if (statusFilter !== 'All' && inq.status !== statusFilter) return false;
        if (serviceFilter !== 'All' && inq.service !== serviceFilter) return false;
        if (q) {
          const hay = `${inq.clientName} ${inq.clientEmail} ${inq.company} ${inq.service} ${inq.inquiryNumber}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) =>
        sortOrder === 'newest'
          ? b.createdAt.localeCompare(a.createdAt)
          : a.createdAt.localeCompare(b.createdAt)
      );
  }, [
    inquiries,
    search,
    statusFilter,
    serviceFilter,
    showArchived,
    onlyUnread,
    onlyImportant,
    sortOrder,
  ]);

  const handleSelectInquiry = async (inq: InquiryRecord) => {
    setSelectedInquiry(inq);
    if (inq.unreadByAdmin) {
      await updateInquiryAdmin(inq.id, { unreadByAdmin: false });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#E8EEE9]">
            Client Inquiries Inbox
          </h2>
          <p className="text-xs text-[#89958E] mt-1">
            Review incoming briefs, update pipeline status, and jump directly into two-way client conversations.
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-[#00C878]">
          {filtered.length} matching · {inquiries.length} total
        </span>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-[#89958E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, company, or ref ID..."
              className="w-full pl-10 pr-4 py-2 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
          >
            <option value="All">All Statuses</option>
            {INQUIRY_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="px-3 py-2 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
          >
            <option value="All">All Services</option>
            {SERVICES.map((svc) => (
              <option key={svc.id} value={svc.title}>
                {svc.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyUnread}
                onChange={(e) => setOnlyUnread(e.target.checked)}
                className="accent-[#00C878]"
              />
              <span>Unread only</span>
            </label>
            <label className="inline-flex items-center gap-2 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyImportant}
                onChange={(e) => setOnlyImportant(e.target.checked)}
                className="accent-[#00C878]"
              />
              <span>Priority / Important</span>
            </label>
            <label className="inline-flex items-center gap-2 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="accent-[#00C878]"
              />
              <span>Include archived</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
            className="text-[#00C878] hover:text-[#E8EEE9] cursor-pointer"
          >
            Sort: {sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}
          </button>
        </div>
      </div>

      {/* Split View: Inquiry List + Detail Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 divide-y divide-[#E8EEE9]/10 rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#89958E]">
              No inquiries match your current filters.
            </div>
          ) : (
            filtered.map((inq) => {
              const active = selectedInquiry?.id === inq.id;
              return (
                <div
                  key={inq.id}
                  onClick={() => handleSelectInquiry(inq)}
                  className={`p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                    active ? 'bg-[#0B2D20]/60' : 'hover:bg-[#0B2D20]/25'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono-tabular text-[#00C878]">
                        {inq.inquiryNumber}
                      </span>
                      {inq.unreadByAdmin && (
                        <>
                          <span className="text-[#89958E]">·</span>
                          <span className="text-[#00C878] font-semibold">Unread</span>
                        </>
                      )}
                      <span className="text-[#89958E]">·</span>
                      <span className="text-[#E8EEE9] font-medium">{inq.status}</span>
                    </div>

                    <h3 className="font-display text-base font-semibold text-[#E8EEE9] truncate">
                      {inq.clientName}{' '}
                      <span className="text-xs font-normal text-[#89958E]">
                        ({inq.company})
                      </span>
                    </h3>

                    <p className="text-xs text-[#89958E] truncate">
                      {inq.service} · {inq.clientEmail}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => updateInquiryAdmin(inq.id, { important: !inq.important })}
                      aria-label="Toggle priority"
                      className={`p-1.5 rounded border border-[#E8EEE9]/12 cursor-pointer ${
                        inq.important ? 'text-[#00C878] border-[#00C878]/50' : 'text-[#89958E]'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${inq.important ? 'fill-current' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateInquiryAdmin(inq.id, { unreadByAdmin: !inq.unreadByAdmin })
                      }
                      aria-label="Toggle unread"
                      className="p-1.5 rounded border border-[#E8EEE9]/12 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer"
                    >
                      <MailOpen className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => updateInquiryAdmin(inq.id, { archived: !inq.archived })}
                      aria-label="Archive inquiry"
                      className="p-1.5 rounded border border-[#E8EEE9]/12 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Inquiry Detail Panel */}
        <div className="xl:col-span-5 rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/85 p-6 space-y-5">
          {!selectedInquiry ? (
            <div className="py-12 text-center text-sm text-[#89958E]">
              Select an inquiry from the inbox to inspect full project brief details and reply.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-[#E8EEE9]/10 pb-4">
                <div>
                  <span className="font-mono-tabular text-xs text-[#00C878]">
                    {selectedInquiry.inquiryNumber}
                  </span>
                  <h3 className="font-display text-xl font-semibold text-[#E8EEE9] mt-1">
                    {selectedInquiry.clientName}
                  </h3>
                  <p className="text-xs text-[#89958E] mt-0.5">
                    {selectedInquiry.clientEmail} · {selectedInquiry.company}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedInquiry(null)}
                  className="p-1.5 rounded border border-[#E8EEE9]/15 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[#89958E]">Service Discipline</p>
                  <p className="text-[#E8EEE9] font-medium mt-0.5">{selectedInquiry.service}</p>
                </div>
                <div>
                  <p className="text-[#89958E]">Estimated Budget</p>
                  <p className="text-[#E8EEE9] font-medium mt-0.5">{selectedInquiry.budget}</p>
                </div>
                <div>
                  <p className="text-[#89958E]">Submitted</p>
                  <p className="font-mono-tabular text-[#E8EEE9] mt-0.5">
                    {new Date(selectedInquiry.createdAt).toLocaleString()}
                  </p>
                </div>
                <div>
                  <label className="text-[#89958E] block">Pipeline Status</label>
                  <select
                    value={
                      inquiries.find((x) => x.id === selectedInquiry.id)?.status ||
                      selectedInquiry.status
                    }
                    onChange={(e) => {
                      const next = e.target.value as InquiryStatus;
                      updateInquiryAdmin(selectedInquiry.id, { status: next });
                      setSelectedInquiry({ ...selectedInquiry, status: next });
                    }}
                    className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                  >
                    {INQUIRY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E8EEE9]/10">
                <p className="text-xs font-mono-tabular tracking-wider text-[#00C878] mb-2">
                  PROJECT DESCRIPTION
                </p>
                <p className="text-sm text-[#E8EEE9]/90 leading-relaxed whitespace-pre-wrap">
                  {selectedInquiry.description}
                </p>
              </div>

              <div className="pt-4 border-t border-[#E8EEE9]/10 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selectedInquiry)}
                  className="px-3 py-2 rounded-md border border-red-400/30 text-red-300 hover:bg-red-950/30 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateInquiryAdmin(selectedInquiry.id, {
                        status: 'Replied',
                        unreadByAdmin: false,
                      });
                    }}
                    className="px-3 py-2 rounded-md border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] hover:border-[#00C878] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-[#00C878]" />
                    <span>Mark Replied</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenConversation(selectedInquiry.conversationId)}
                    className="px-4 py-2 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Open Conversation</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050706]/88"
        >
          <div className="w-full max-w-md rounded-xl border border-red-400/35 bg-[#06120D] p-6 space-y-5">
            <h3 className="font-display text-lg font-semibold text-[#E8EEE9]">
              Delete Inquiry {deleteTarget.inquiryNumber}?
            </h3>
            <p className="text-xs text-[#89958E]">
              This removes the inquiry record from the inbox permanently.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-md border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteInquiryAdmin(deleteTarget.id);
                  if (selectedInquiry?.id === deleteTarget.id) setSelectedInquiry(null);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-md bg-red-500 text-[#050706] text-xs font-semibold cursor-pointer"
              >
                Delete Inquiry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
