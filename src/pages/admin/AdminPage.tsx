import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  Bell,
  ExternalLink,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  PhoneCall,
  Settings,
  X,
} from 'lucide-react';
import CursorEnvironment from '../../components/CursorEnvironment';
import { auth, PRIMARY_ADMIN_EMAIL } from '../../firebase/config';
import {
  markNotificationRead,
  subscribeAllConversationsAdmin,
  subscribeAllProjectsAdmin,
  subscribeInquiriesAdmin,
  subscribeNotificationsAdmin,
  verifyAdminAccess,
} from '../../firebase/services';
import {
  AdminProfile,
  ConversationRecord,
  InquiryRecord,
  NotificationRecord,
  ProjectRecord,
} from '../../firebase/types';
import AdminAccountSettings from './AdminAccountSettings';
import AdminContactSettings from './AdminContactSettings';
import AdminInquiries from './AdminInquiries';
import AdminLogin from './AdminLogin';
import AdminMessages from './AdminMessages';
import AdminNotifications from './AdminNotifications';
import AdminOverview, { AdminTabId } from './AdminOverview';
import AdminProjects from './AdminProjects';

interface AdminPageProps {
  onNavigateRoute: (path: string) => void;
}

export default function AdminPage({ onNavigateRoute }: AdminPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [unauthorizedReason, setUnauthorizedReason] = useState<
    'not_admin' | 'unverified_owner' | null
  >(null);

  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const checkAdmin = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setAdminProfile(null);
      setUnauthorizedReason(null);
      setAuthReady(true);
      return;
    }

    const profile = await verifyAdminAccess(firebaseUser);
    if (profile) {
      setAdminProfile(profile);
      setUnauthorizedReason(null);
    } else if (
      firebaseUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() &&
      !firebaseUser.emailVerified
    ) {
      setAdminProfile(null);
      setUnauthorizedReason('unverified_owner');
    } else {
      setAdminProfile(null);
      setUnauthorizedReason('not_admin');
    }
    setAuthReady(true);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      checkAdmin(fbUser);
    });
    return () => unsub();
  }, [checkAdmin]);

  // Subscribe to live Firestore collections once verified as Admin
  useEffect(() => {
    if (!adminProfile) return;
    const unsubProjects = subscribeAllProjectsAdmin(setProjects);
    const unsubInquiries = subscribeInquiriesAdmin(setInquiries);
    const unsubConvs = subscribeAllConversationsAdmin(setConversations);
    const unsubNotifs = subscribeNotificationsAdmin(setNotifications);

    return () => {
      unsubProjects();
      unsubInquiries();
      unsubConvs();
      unsubNotifs();
    };
  }, [adminProfile]);

  const unreadInquiriesCount = inquiries.filter((i) => i.unreadByAdmin && !i.archived).length;
  const unreadMessagesCount = conversations.reduce(
    (acc, c) => acc + (c.unreadByAdminCount || 0),
    0
  );
  const unreadNotifs = notifications.filter((n) => !n.read);

  const openConversation = (convId: string) => {
    setSelectedConversationId(convId);
    setActiveTab('messages');
    setNotifMenuOpen(false);
    setSidebarOpen(false);
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#050706] text-[#E8EEE9] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#89958E]">
          <Loader2 className="w-5 h-5 animate-spin text-[#00C878]" />
          <span>Verifying XYLOFY Studio session...</span>
        </div>
      </div>
    );
  }

  if (!adminProfile) {
    return (
      <div className="relative min-h-screen bg-[#050706] text-[#E8EEE9]">
        <CursorEnvironment intensity="subtle" />
        <div className="relative z-10">
          <AdminLogin
            currentUser={user}
            unauthorizedReason={unauthorizedReason}
            onBackToSite={() => onNavigateRoute('/')}
            onGoToClientPortal={() => onNavigateRoute('/client/messages')}
            onRecheckAdmin={() => checkAdmin(auth.currentUser)}
          />
        </div>
      </div>
    );
  }

  const navItems: {
    id: AdminTabId;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'projects', label: 'Projects', icon: FolderKanban, badge: projects.length },
    { id: 'inquiries', label: 'Inquiries', icon: Inbox, badge: unreadInquiriesCount },
    { id: 'messages', label: 'Client Messages', icon: MessageSquare, badge: unreadMessagesCount },
    { id: 'settings', label: 'Contact Settings', icon: PhoneCall },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifs.length },
    { id: 'account', label: 'Account Settings', icon: Settings },
  ];

  return (
    <div className="relative min-h-screen bg-[#050706] text-[#E8EEE9] flex">
      <CursorEnvironment intensity="subtle" />

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#050706]/80 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 border-r border-[#E8EEE9]/12 bg-[#06120D]/95 flex flex-col transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#E8EEE9]/10 flex items-center justify-between">
          <div>
            <span className="font-display text-lg font-bold tracking-[0.15em] text-[#E8EEE9]">
              XYLOFY
            </span>
            <span className="block font-mono-tabular text-[10px] tracking-[0.2em] text-[#00C878]">
              CONTROL CENTER
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-[#89958E] hover:text-[#E8EEE9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Admin Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-lg text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00C878] text-[#050706] font-semibold'
                    : 'text-[#89958E] hover:text-[#E8EEE9] hover:bg-[#0B2D20]/45'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      active ? 'text-[#050706]' : 'text-[#00C878]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E8EEE9]/10 space-y-1.5">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateRoute('/');
            }}
            className="w-full px-3.5 py-2 rounded-lg text-xs text-[#89958E] hover:text-[#00C878] hover:bg-[#0B2D20]/40 flex items-center justify-between transition-colors"
          >
            <span>View Public Site</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-3.5 py-2 rounded-lg text-xs text-red-300 hover:bg-red-950/35 flex items-center gap-2.5 cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-[#E8EEE9]/10 bg-[#050706]/92 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-md border border-[#E8EEE9]/15 text-[#E8EEE9]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-display text-base sm:text-lg font-semibold text-[#E8EEE9]">
              {navItems.find((n) => n.id === activeTab)?.label || 'Overview'}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            {/* Notification Bell + Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifMenuOpen((prev) => !prev)}
                aria-label="Toggle notifications"
                className="relative p-2 rounded-md border border-[#E8EEE9]/15 text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#00C878] text-[#050706] font-mono-tabular text-[10px] font-bold flex items-center justify-center">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>

              {notifMenuOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#E8EEE9]/15 bg-[#06120D] shadow-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[#E8EEE9]/10 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#E8EEE9]">
                      Notifications ({unreadNotifs.length} unread)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifMenuOpen(false);
                        setActiveTab('notifications');
                      }}
                      className="text-[#00C878] hover:text-[#E8EEE9] cursor-pointer"
                    >
                      View All
                    </button>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-[#E8EEE9]/10">
                    {notifications.slice(0, 6).length === 0 ? (
                      <p className="p-4 text-xs text-[#89958E] text-center">
                        No recent notifications.
                      </p>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={async () => {
                            if (!n.read) await markNotificationRead(n.id, true);
                            if (n.conversationId) {
                              openConversation(n.conversationId);
                            } else {
                              setNotifMenuOpen(false);
                              setActiveTab('inquiries');
                            }
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#0B2D20]/40 cursor-pointer ${
                            !n.read ? 'bg-[#0B2D20]/30' : ''
                          }`}
                        >
                          <p className="text-xs font-medium text-[#E8EEE9] truncate">{n.title}</p>
                          <p className="text-[11px] text-[#89958E] truncate mt-0.5">{n.summary}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden sm:block text-right">
              <p className="text-xs font-medium text-[#E8EEE9]">{adminProfile.displayName}</p>
              <p className="text-[11px] text-[#89958E]">{adminProfile.email}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverview
              projects={projects}
              inquiries={inquiries}
              conversations={conversations}
              onNavigateTab={setActiveTab}
              onOpenConversation={openConversation}
            />
          )}
          {activeTab === 'projects' && <AdminProjects projects={projects} />}
          {activeTab === 'inquiries' && (
            <AdminInquiries inquiries={inquiries} onOpenConversation={openConversation} />
          )}
          {activeTab === 'messages' && (
            <AdminMessages
              conversations={conversations}
              selectedConversationId={selectedConversationId}
              onSelectConversation={setSelectedConversationId}
              adminProfile={adminProfile}
            />
          )}
          {activeTab === 'settings' && <AdminContactSettings />}
          {activeTab === 'notifications' && (
            <AdminNotifications
              notifications={notifications}
              onOpenInquiryTab={() => setActiveTab('inquiries')}
              onOpenConversation={openConversation}
              onOpenProjectsTab={() => setActiveTab('projects')}
            />
          )}
          {activeTab === 'account' && (
            <AdminAccountSettings adminProfile={adminProfile} onLogout={handleLogout} />
          )}
        </main>
      </div>
    </div>
  );
}
