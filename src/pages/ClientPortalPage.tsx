import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendEmailVerification,
  sendSignInLinkToEmail,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  FileText,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Paperclip,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import CursorEnvironment from '../components/CursorEnvironment';
import { auth } from '../firebase/config';
import {
  markConversationRead,
  sanitizeHref,
  sendConversationMessage,
  subscribeClientConversations,
  subscribeConversationMessages,
  uploadConversationAttachment,
} from '../firebase/services';
import {
  ConversationRecord,
  MessageAttachment,
  MessageRecord,
} from '../firebase/types';

interface ClientPortalPageProps {
  onNavigateRoute: (path: string) => void;
}

const MAGIC_LINK_STORAGE_KEY = 'xylofy_client_link_email';

export default function ClientPortalPage({ onNavigateRoute }: ClientPortalPageProps) {
  const params = new URLSearchParams(window.location.search);
  const initialEmail = params.get('email') || '';
  const initialRef = params.get('ref') || '';

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<'magic' | 'password' | 'register'>('magic');
  const [emailInput, setEmailInput] = useState(initialEmail);
  const [passwordInput, setPasswordInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  // Complete passwordless email magic link sign-in if returning from email link
  useEffect(() => {
    if (!isSignInWithEmailLink(auth, window.location.href)) return;
    const saved = window.localStorage.getItem(MAGIC_LINK_STORAGE_KEY) || initialEmail;
    if (!saved) {
      setAuthNotice('Enter the email address you requested the magic link with to complete sign-in.');
      return;
    }
    setAuthLoading(true);
    signInWithEmailLink(auth, saved, window.location.href)
      .then(() => {
        window.localStorage.removeItem(MAGIC_LINK_STORAGE_KEY);
        window.history.replaceState({}, '', '/client/messages');
      })
      .catch(() => {
        setAuthError('Magic link expired or already used. Request a fresh link below.');
      })
      .finally(() => setAuthLoading(false));
  }, [initialEmail]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Subscribe strictly to the verified client's own conversations
  useEffect(() => {
    if (!user || !user.email || !user.emailVerified) {
      setConversations([]);
      return;
    }
    const unsub = subscribeClientConversations(
      user.email,
      (list) => {
        setConversations(list);
        if (list.length > 0 && !activeId) {
          const refMatch = initialRef
            ? list.find((c) => c.inquiryNumber.toLowerCase() === initialRef.toLowerCase())
            : null;
          setActiveId(refMatch ? refMatch.id : list[0].id);
        }
      },
      (err) => {
        setChatError(err.message);
      }
    );
    return () => unsub();
  }, [user, activeId, initialRef]);

  useEffect(() => {
    if (!activeId || !user?.emailVerified) {
      setMessages([]);
      return;
    }
    const unsub = subscribeConversationMessages(
      activeId,
      (msgs) => {
        setMessages(msgs);
        const unread = msgs.filter((m) => !m.readByClient && m.senderRole === 'admin');
        if (unread.length > 0) {
          markConversationRead(activeId, 'client', unread);
        }
      },
      (err) => {
        setChatError(err.message);
      }
    );
    return () => unsub();
  }, [activeId, user]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleMagicLinkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = emailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter the email address used on your inquiry.');
      return;
    }
    setAuthLoading(true);
    try {
      // If returning with an active magic link URL but missing localStorage email, finish link login
      if (isSignInWithEmailLink(auth, window.location.href)) {
        await signInWithEmailLink(auth, cleanEmail, window.location.href);
        window.history.replaceState({}, '', '/client/messages');
        return;
      }

      await sendSignInLinkToEmail(auth, cleanEmail, {
        url: `${window.location.origin}/client/messages`,
        handleCodeInApp: true,
      });
      window.localStorage.setItem(MAGIC_LINK_STORAGE_KEY, cleanEmail);
      setAuthNotice(
        `Secure sign-in link sent to ${cleanEmail}. Open the link in your inbox to enter your private client thread.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setAuthError(
        msg.includes('operation-not-allowed')
          ? 'Email link sign-in is not yet enabled in Firebase Auth. Use Google Sign-In or Email & Password below.'
          : 'Unable to send sign-in link. Please verify your email or use Google Sign-In.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const cleanEmail = emailInput.trim();
    if (!cleanEmail || passwordInput.length < 6) {
      setAuthError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setAuthLoading(true);
    try {
      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, passwordInput);
        await sendEmailVerification(cred.user);
        setAuthNotice('Account created. Verify your inbox link to unlock your inquiry threads.');
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, passwordInput);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setAuthError(
        msg.includes('invalid-credential') || msg.includes('wrong-password')
          ? 'Incorrect email or password.'
          : msg.includes('email-already-in-use')
            ? 'An account already exists with this email. Switch to Sign In.'
            : 'Authentication could not be completed. Please try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthNotice('');
    setAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Google sign-in could not be completed.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAttachmentUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeId) return;
    setChatError('');
    try {
      setUploadPct(0);
      const uploaded = await uploadConversationAttachment(activeId, file, setUploadPct);
      setAttachments((prev) => [...prev, uploaded]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Attachment upload failed.');
    } finally {
      setUploadPct(null);
      e.target.value = '';
    }
  };

  const handleSendReply = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!activeId || !user || sending) return;
    if (!draft.trim() && attachments.length === 0) return;

    const currentConv = conversations.find((c) => c.id === activeId);
    setSending(true);
    setChatError('');
    try {
      await sendConversationMessage({
        conversationId: activeId,
        senderRole: 'client',
        senderName: user.displayName || currentConv?.clientName || user.email || 'Client',
        text: draft,
        attachments,
        clientUid: user.uid,
      });
      setDraft('');
      setAttachments([]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeId) || null;

  return (
    <div className="relative min-h-screen bg-[#050706] text-[#E8EEE9]">
      <CursorEnvironment intensity="subtle" />

      <div className="relative z-10 max-w-[1360px] mx-auto px-5 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8EEE9]/12 pb-5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigateRoute('/')}
              className="inline-flex items-center gap-2 text-xs text-[#89958E] hover:text-[#00C878] cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>XYLOFY Public Site</span>
            </button>
            <span className="text-[#E8EEE9]/20">|</span>
            <div>
              <span className="font-display text-base font-bold tracking-[0.14em] text-[#E8EEE9]">
                XYLOFY
              </span>
              <span className="ml-2 font-mono-tabular text-xs text-[#00C878]">
                CLIENT PORTAL
              </span>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-4 text-xs">
              <div className="text-right hidden sm:block">
                <p className="text-[#E8EEE9] font-medium">{user.email}</p>
                <p className="text-[#00C878] text-[11px]">
                  {user.emailVerified ? 'Verified Client Session' : 'Verification Pending'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="px-3.5 py-2 rounded-md border border-[#E8EEE9]/15 text-[#E8EEE9] hover:border-red-400/50 hover:text-red-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </header>

        {!authReady ? (
          <div className="py-24 flex items-center justify-center gap-3 text-sm text-[#89958E]">
            <Loader2 className="w-5 h-5 animate-spin text-[#00C878]" />
            <span>Loading secure messaging session...</span>
          </div>
        ) : !user ? (
          /* Client Login Gate */
          <div className="max-w-md mx-auto py-8">
            <div className="rounded-xl border border-[#E8EEE9]/15 bg-[#06120D]/95 p-7 sm:p-9 space-y-6 shadow-2xl">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-mono-tabular text-[#00C878]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>PRIVATE CLIENT ACCESS</span>
                </div>
                <h1 className="font-display text-2xl font-semibold text-[#E8EEE9]">
                  Access Your Studio Thread
                </h1>
                <p className="text-xs text-[#89958E] leading-relaxed">
                  Sign in with the same verified email address used in your XYLOFY project inquiry to view replies and share files securely.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#050706] border border-[#E8EEE9]/12 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('magic');
                    setAuthError('');
                    setAuthNotice('');
                  }}
                  className={`py-1.5 rounded cursor-pointer transition-colors ${
                    authMode === 'magic' ? 'bg-[#00C878] text-[#050706] font-semibold' : 'text-[#89958E]'
                  }`}
                >
                  Email Link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('password');
                    setAuthError('');
                    setAuthNotice('');
                  }}
                  className={`py-1.5 rounded cursor-pointer transition-colors ${
                    authMode === 'password' ? 'bg-[#00C878] text-[#050706] font-semibold' : 'text-[#89958E]'
                  }`}
                >
                  Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                    setAuthNotice('');
                  }}
                  className={`py-1.5 rounded cursor-pointer transition-colors ${
                    authMode === 'register' ? 'bg-[#00C878] text-[#050706] font-semibold' : 'text-[#89958E]'
                  }`}
                >
                  Register
                </button>
              </div>

              {authError && (
                <div className="p-3 rounded-lg border border-red-400/40 bg-red-950/30 text-xs text-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}
              {authNotice && (
                <div className="p-3 rounded-lg border border-[#00C878]/45 bg-[#061A13] text-xs text-[#E8EEE9] flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#00C878] shrink-0 mt-0.5" />
                  <span>{authNotice}</span>
                </div>
              )}

              {authMode === 'magic' ? (
                <form onSubmit={handleMagicLinkSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                      Inquiry Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#89958E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="alex@company.com"
                        className="w-full pl-10 pr-4 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {authLoading ? 'Sending Link...' : 'Send Passwordless Sign-In Link'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handlePasswordAuth} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                      Inquiry Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="alex@company.com"
                      className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] focus:outline-none focus:border-[#00C878]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-3 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {authLoading
                      ? 'Please wait...'
                      : authMode === 'register'
                        ? 'Create Verified Client Account'
                        : 'Sign In'}
                  </button>
                </form>
              )}

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#E8EEE9]/10" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                  <span className="bg-[#06120D] px-3 text-[#89958E]">Or</span>
                </div>
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 rounded-md border border-[#E8EEE9]/16 bg-[#050706] hover:border-[#00C878] text-[#E8EEE9] text-xs font-medium cursor-pointer transition-colors"
              >
                Continue with Google
              </button>
            </div>
          </div>
        ) : !user.emailVerified ? (
          /* Enforce verified email before exposing inquiry conversations */
          <div className="max-w-md mx-auto py-12">
            <div className="rounded-xl border border-[#00C878]/40 bg-[#06120D]/95 p-8 space-y-5 text-center">
              <Mail className="w-8 h-8 text-[#00C878] mx-auto" />
              <h2 className="font-display text-xl font-semibold text-[#E8EEE9]">
                Verify Your Email Address
              </h2>
              <p className="text-xs text-[#89958E] leading-relaxed">
                To guarantee private tenant isolation, verify <span className="text-[#E8EEE9]">{user.email}</span> via the link sent to your inbox before accessing project conversations.
              </p>
              {authNotice && <p className="text-xs text-[#00C878]">{authNotice}</p>}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await sendEmailVerification(user);
                    setAuthNotice(`Verification email re-sent to ${user.email}.`);
                  }}
                  className="w-full py-2.5 rounded-md bg-[#00C878] text-[#050706] text-xs font-semibold cursor-pointer"
                >
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await user.reload();
                    setUser(auth.currentUser);
                  }}
                  className="w-full py-2.5 rounded-md border border-[#E8EEE9]/15 text-xs text-[#E8EEE9] hover:border-[#00C878] cursor-pointer"
                >
                  I Have Verified — Refresh Session
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Authenticated Two-Way Client Workspace */
          <div className="grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/85 overflow-hidden min-h-[600px] max-h-[760px]">
            {/* Client Threads Sidebar */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E8EEE9]/10 flex flex-col max-h-[240px] lg:max-h-full">
              <div className="p-4 border-b border-[#E8EEE9]/10">
                <h2 className="font-display text-base font-semibold text-[#E8EEE9]">
                  Your Conversations ({conversations.length})
                </h2>
                <p className="text-[11px] text-[#89958E] mt-0.5">
                  Showing threads matching {user.email}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-[#E8EEE9]/8">
                {conversations.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <MessageSquare className="w-6 h-6 text-[#00C878] mx-auto opacity-75" />
                    <p className="text-xs text-[#89958E] leading-relaxed">
                      No inquiries found for <span className="text-[#E8EEE9]">{user.email}</span>. Submit a project inquiry on the homepage using this email to start a thread.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateRoute('/')}
                      className="px-4 py-2 rounded-md bg-[#00C878] text-[#050706] text-xs font-semibold cursor-pointer"
                    >
                      Submit New Inquiry
                    </button>
                  </div>
                ) : (
                  conversations.map((conv) => {
                    const selected = conv.id === activeId;
                    return (
                      <button
                        key={conv.id}
                        type="button"
                        onClick={() => setActiveId(conv.id)}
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
                            {conv.service}
                          </p>
                          {conv.unreadByClientCount > 0 && (
                            <span className="font-mono-tabular text-[11px] font-bold text-[#00C878]">
                              {conv.unreadByClientCount} new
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

            {/* Active Chat Panel */}
            <div className="lg:col-span-8 flex flex-col h-[500px] lg:h-[680px]">
              {!activeConversation ? (
                <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#89958E]">
                  Select a project thread to read studio updates and reply.
                </div>
              ) : (
                <>
                  <div className="p-4 sm:px-6 border-b border-[#E8EEE9]/10 bg-[#050706]/55 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono-tabular text-[#00C878]">
                          {activeConversation.inquiryNumber}
                        </span>
                        <span className="text-[#89958E]">·</span>
                        <span className="text-[#89958E]">{activeConversation.status}</span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#E8EEE9]">
                        {activeConversation.service}
                      </h3>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                    {messages.map((msg) => {
                      const isClientMsg = msg.senderRole === 'client';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isClientMsg ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-xl px-4 py-3 text-sm space-y-2 ${
                              isClientMsg
                                ? 'bg-[#00C878]/15 border border-[#00C878]/40 text-[#E8EEE9]'
                                : 'bg-[#050706] border border-[#E8EEE9]/12 text-[#E8EEE9]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-4 text-[11px] text-[#89958E]">
                              <span className={!isClientMsg ? 'text-[#00C878] font-semibold' : 'text-[#E8EEE9] font-medium'}>
                                {!isClientMsg ? `${msg.senderName} · XYLOFY Studio` : 'You'}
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

                          {isClientMsg && (
                            <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#89958E]">
                              {msg.readByAdmin ? (
                                <>
                                  <CheckCheck className="w-3 h-3 text-[#00C878]" />
                                  <span>Read by Studio</span>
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
                    <div ref={endRef} />
                  </div>

                  <form
                    onSubmit={handleSendReply}
                    className="p-4 border-t border-[#E8EEE9]/10 bg-[#050706]/75 space-y-3"
                  >
                    {chatError && <p className="text-xs text-red-300">{chatError}</p>}
                    {uploadPct !== null && (
                      <p className="text-xs font-mono-tabular text-[#00C878]">
                        Uploading file... {uploadPct}%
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
                        aria-label="Attach file (max 5MB)"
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
                            handleSendReply();
                          }
                        }}
                        placeholder="Write a message to XYLOFY Digital Agency..."
                        className="flex-1 px-3.5 py-2 rounded-md bg-[#06120D] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/50 focus:outline-none focus:border-[#00C878] resize-none"
                      />

                      <button
                        type="submit"
                        disabled={sending || (!draft.trim() && attachments.length === 0)}
                        className="px-4 py-2.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] disabled:opacity-50 text-[#050706] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                      >
                        {sending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>Send</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
