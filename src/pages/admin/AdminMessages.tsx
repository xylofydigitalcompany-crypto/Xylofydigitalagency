import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  FileText,
  Loader2,
  Paperclip,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  markConversationRead,
  sanitizeHref,
  sendConversationMessage,
  subscribeConversationMessages,
  updateConversationStatusAdmin,
  uploadConversationAttachment,
} from '../../firebase/services';
import {
  AdminProfile,
  ConversationRecord,
  ConversationStatus,
  MessageAttachment,
  MessageRecord,
} from '../../firebase/types';

interface AdminMessagesProps {
  conversations: ConversationRecord[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string) => void;
  adminProfile: AdminProfile;
}

const CONV_STATUSES: ConversationStatus[] = [
  'Open',
  'Awaiting Client',
  'Awaiting Studio',
  'Resolved',
];

export default function AdminMessages({
  conversations,
  selectedConversationId,
  onSelectConversation,
  adminProfile,
}: AdminMessagesProps) {
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const activeId = selectedConversationId || conversations[0]?.id || null;
  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      `${c.clientName} ${c.clientEmail} ${c.inquiryNumber} ${c.service}`.toLowerCase().includes(q)
    );
  }, [conversations, search]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeConversationMessages(
      activeId,
      (msgs) => {
        setMessages(msgs);
        const unread = msgs.filter((m) => !m.readByAdmin && m.senderRole === 'client');
        if (unread.length > 0) {
          markConversationRead(activeId, 'admin', unread);
        }
      },
      (err) => {
        setError(err.message);
      }
    );
    return () => unsub();
  }, [activeId]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleAttachmentUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeId) return;
    setError('');
    try {
      setUploadPct(0);
      const uploaded = await uploadConversationAttachment(activeId, file, setUploadPct);
      setAttachments((prev) => [...prev, uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Attachment upload failed.');
    } finally {
      setUploadPct(null);
      e.target.value = '';
    }
  };

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!activeId || sending) return;
    if (!draft.trim() && attachments.length === 0) return;

    setSending(true);
    setError('');
    try {
      await sendConversationMessage({
        conversationId: activeId,
        senderRole: 'admin',
        senderName: adminProfile.displayName || 'XYLOFY Studio',
        text: draft,
        attachments,
      });
      setDraft('');
      setAttachments([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#E8EEE9]">
          Client Messaging Workspace
        </h2>
        <p className="text-xs text-[#89958E] mt-1">
          Real-time two-way communication synced securely with the authenticated Client Portal.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/85 overflow-hidden min-h-[620px] max-h-[760px]">
        {/* Left Thread List */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E8EEE9]/10 flex flex-col max-h-[260px] lg:max-h-full">
          <div className="p-3 border-b border-[#E8EEE9]/10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#89958E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter threads..."
                className="w-full pl-9 pr-3 py-2 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#E8EEE9]/8">
            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#89958E]">
                No client conversations yet.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const selected = conv.id === activeId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      selected ? 'bg-[#0B2D20]/65' : 'hover:bg-[#0B2D20]/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-tabular text-[#00C878]">
                        {conv.inquiryNumber}
                      </span>
                      <span className="text-[#89958E]">{conv.status}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className="text-sm font-semibold text-[#E8EEE9] truncate">
                        {conv.clientName}
                      </p>
                      {conv.unreadByAdminCount > 0 && (
                        <span className="font-mono-tabular text-[11px] font-bold text-[#00C878] shrink-0">
                          {conv.unreadByAdminCount} new
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#89958E] truncate mt-1">
                      {conv.lastMessage}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Active Conversation Stream */}
        <div className="lg:col-span-8 flex flex-col h-[520px] lg:h-[700px]">
          {!activeConversation ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#89958E]">
              Select a conversation thread on the left to inspect and reply.
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="p-4 sm:px-6 border-b border-[#E8EEE9]/10 flex flex-wrap items-center justify-between gap-4 bg-[#050706]/55">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono-tabular text-[#00C878]">
                      {activeConversation.inquiryNumber}
                    </span>
                    <span className="text-[#89958E]">·</span>
                    <span className="text-[#89958E]">{activeConversation.service}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#E8EEE9]">
                    {activeConversation.clientName}{' '}
                    <span className="text-xs font-normal text-[#89958E]">
                      ({activeConversation.clientEmail})
                    </span>
                  </h3>
                </div>

                <select
                  value={activeConversation.status}
                  onChange={(e) =>
                    updateConversationStatusAdmin(
                      activeConversation.id,
                      e.target.value as ConversationStatus
                    )
                  }
                  className="px-3 py-1.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                >
                  {CONV_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Message Stream */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {messages.map((msg) => {
                  const isAdminMsg = msg.senderRole === 'admin';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-xl px-4 py-3 text-sm space-y-2 ${
                          isAdminMsg
                            ? 'bg-[#00C878]/15 border border-[#00C878]/40 text-[#E8EEE9]'
                            : 'bg-[#050706] border border-[#E8EEE9]/12 text-[#E8EEE9]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4 text-[11px] text-[#89958E]">
                          <span className={isAdminMsg ? 'text-[#00C878] font-semibold' : 'font-medium text-[#E8EEE9]'}>
                            {isAdminMsg ? `${msg.senderName} · Studio` : msg.senderName}
                          </span>
                          <span className="font-mono-tabular">
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>

                        <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="pt-2 space-y-1.5">
                            {msg.attachments.map((att, aIdx) => (
                              <a
                                key={`${att.url}-${aIdx}`}
                                href={sanitizeHref(att.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#061A13] border border-[#E8EEE9]/15 text-xs text-[#00C878] hover:border-[#00C878]"
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{att.name}</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      {isAdminMsg && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#89958E]">
                          {msg.readByClient ? (
                            <>
                              <CheckCheck className="w-3 h-3 text-[#00C878]" />
                              <span>Read by client</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Delivered</span>
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  );
                })}
                <div ref={threadEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-4 border-t border-[#E8EEE9]/10 bg-[#050706]/75 space-y-3"
              >
                {error && <p className="text-xs text-red-300">{error}</p>}
                {uploadPct !== null && (
                  <p className="text-xs font-mono-tabular text-[#00C878]">
                    Uploading attachment... {uploadPct}%
                  </p>
                )}

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att, idx) => (
                      <span
                        key={`${att.url}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#061A13] border border-[#00C878]/40 text-xs text-[#E8EEE9]"
                      >
                        <span className="truncate max-w-[160px]">{att.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[#89958E] hover:text-red-300 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <label
                    aria-label="Attach file"
                    className="p-2.5 rounded-md border border-[#E8EEE9]/15 text-[#89958E] hover:text-[#00C878] hover:border-[#00C878] cursor-pointer shrink-0 transition-colors"
                  >
                    <Paperclip className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*,application/pdf,text/plain"
                      onChange={handleAttachmentUpload}
                      className="sr-only"
                    />
                  </label>

                  <textarea
                    rows={2}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Reply as XYLOFY Studio... (Enter to send, Shift+Enter for new line)"
                    className="flex-1 px-3.5 py-2 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/50 focus:outline-none focus:border-[#00C878] resize-none"
                  />

                  <button
                    type="submit"
                    disabled={sending || (!draft.trim() && attachments.length === 0)}
                    className="px-4 py-2.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] disabled:opacity-50 text-[#050706] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>Send</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
