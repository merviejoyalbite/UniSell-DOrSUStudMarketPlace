import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Heart,
  Home,
  MessageCircle,
  Monitor,
  Moon,
  Plus,
  Search,
  Store,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { BrandMark } from './components/BrandMark';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SyncProgressBar } from './components/Skeletons';
import { StoreProvider, useStore } from './context/StoreContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { AdminPortalApp } from './pages/AdminPortalApp';
import { LoginPage, SignUpPage, WelcomePage } from './pages/AuthPages';
import { ListingDetailsPage } from './pages/ListingDetailsPage';
import { FavoritesPage, HomePage, SearchPage } from './pages/MarketplacePages';
import { ChatPage, MessagesPage, NotificationsPage } from './pages/MessagesPages';
import { PostListingPage } from './pages/PostListingPage';
import {
  EditProfilePage,
  ProfilePage,
  SellerDashboardPage,
  SettingsPage,
} from './pages/ProfilePages';
import type { AppNotification, RouteName } from './types';
import { isStandaloneApp } from './utils/helpers';

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    window.location.hash === '#/admin'
  );
}

function StudentAppShell({ onOpenAdminPortal }: { onOpenAdminPortal: () => void }) {
  const { user, unreadNotifications, unreadMessages, isSyncingCloud } = useStore();
  const { resolved, toggle } = useTheme();
  const { showToast } = useToast();

  const [authView, setAuthView] = useState<'welcome' | 'login' | 'signup'>('welcome');
  const [pendingLoginEmail, setPendingLoginEmail] = useState('');
  const [pendingSignupEmail, setPendingSignupEmail] = useState('');
  const [loginNotice, setLoginNotice] = useState<'created' | 'exists' | null>(null);
  const [route, setRoute] = useState<RouteName>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedListingId, setSelectedListingId] = useState<number | null>(null);
  const [editListingId, setEditListingId] = useState<number | null>(null);
  const [selectedChatId, setSelectedChatId] = useState<number | null>(null);

  const navStackRef = useRef<RouteName[]>([]);
  const lastBackPressRef = useRef(0);
  const isExitingRef = useRef(false);
  const stateRef = useRef({ user, authView, route });
  stateRef.current = { user, authView, route };

  const pushHistoryGuard = () => {
    if (typeof window === 'undefined' || isAdminPath()) return;
    if (!window.history.state?.unisellGuard) {
      window.history.pushState({ unisellGuard: true }, '', window.location.href);
    }
  };

  useEffect(() => {
    navStackRef.current = [];
    lastBackPressRef.current = 0;
  }, [user?.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    pushHistoryGuard();

    const handlePopState = (e: PopStateEvent) => {
      if (isAdminPath() || isExitingRef.current) return;
      if ((e.state as { unisellGuard?: boolean } | null)?.unisellGuard) return;

      const current = stateRef.current;

      // Signed-out screens: return from Login/SignUp to Welcome first.
      if (!current.user) {
        if (current.authView !== 'welcome') {
          lastBackPressRef.current = 0;
          setPendingLoginEmail('');
          setPendingSignupEmail('');
          setLoginNotice(null);
          setAuthView('welcome');
          pushHistoryGuard();
          return;
        }
      } else if (current.route !== 'home') {
        lastBackPressRef.current = 0;
        const prev = navStackRef.current.pop();
        const fallback: RouteName =
          current.route === 'chat'
            ? 'messages'
            : current.route === 'edit-profile' || current.route === 'settings'
              ? 'profile'
              : 'home';
        setRoute(prev && prev !== current.route ? prev : fallback);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        pushHistoryGuard();
        return;
      }

      // Root screen (Home or Welcome): require 2 Back presses within 2 seconds to exit.
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        lastBackPressRef.current = 0;
        isExitingRef.current = true;
        window.history.back();
        window.setTimeout(() => {
          isExitingRef.current = false;
        }, 600);
        return;
      }

      lastBackPressRef.current = now;
      showToast('Press back again to exit', 'info');
      pushHistoryGuard();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [showToast]);

  const navigateTo = (next: RouteName) => {
    lastBackPressRef.current = 0;
    if (next === 'home') {
      navStackRef.current = [];
    } else if (next !== route) {
      const stack = navStackRef.current;
      if (stack[stack.length - 1] !== route) {
        stack.push(route);
        if (stack.length > 20) stack.shift();
      }
    }
    setRoute(next);
    pushHistoryGuard();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = (fallback: RouteName = 'home') => {
    lastBackPressRef.current = 0;
    const prev = navStackRef.current.pop();
    setRoute(prev && prev !== route ? prev : fallback);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!user) {
    if (authView === 'login') {
      return (
        <LoginPage
          key={`${pendingLoginEmail}-${loginNotice ?? 'default'}`}
          initialEmail={pendingLoginEmail}
          notice={loginNotice}
          onBack={() => {
            setPendingLoginEmail('');
            setLoginNotice(null);
            setAuthView('welcome');
          }}
          onSignup={(prefillEmail) => {
            setPendingLoginEmail('');
            setLoginNotice(null);
            setPendingSignupEmail(prefillEmail ?? '');
            setAuthView('signup');
          }}
          onSuccess={(role) => {
            setPendingLoginEmail('');
            setPendingSignupEmail('');
            setLoginNotice(null);
            navStackRef.current = [];
            lastBackPressRef.current = 0;
            if (role === 'admin') {
              onOpenAdminPortal();
            } else {
              setRoute('home');
            }
          }}
        />
      );
    }
    if (authView === 'signup') {
      return (
        <SignUpPage
          key={pendingSignupEmail || 'signup'}
          initialEmail={pendingSignupEmail}
          onBack={() => {
            setPendingSignupEmail('');
            setAuthView('welcome');
          }}
          onLogin={() => {
            setPendingLoginEmail(pendingSignupEmail);
            setLoginNotice(null);
            setPendingSignupEmail('');
            setAuthView('login');
          }}
          onAlreadyRegistered={(existingEmail) => {
            setPendingSignupEmail('');
            setPendingLoginEmail(existingEmail);
            setLoginNotice('exists');
            setAuthView('login');
          }}
          onSuccess={(registeredEmail) => {
            setPendingSignupEmail('');
            setPendingLoginEmail(registeredEmail);
            setLoginNotice('created');
            setAuthView('login');
          }}
        />
      );
    }
    return (
      <WelcomePage
        onLogin={() => {
          setPendingLoginEmail('');
          setLoginNotice(null);
          setAuthView('login');
        }}
        onSignup={() => {
          setPendingSignupEmail('');
          setLoginNotice(null);
          setAuthView('signup');
        }}
        onOpenAdminPortal={onOpenAdminPortal}
      />
    );
  }

  const openListing = (id: number) => {
    setSelectedListingId(id);
    navigateTo('details');
  };

  const openSearch = (initial = '') => {
    setSearchQuery(initial);
    navigateTo('search');
  };

  const openPost = (editId: number | null = null) => {
    setEditListingId(editId);
    navigateTo('post');
  };

  const openChat = (chatId: number) => {
    setSelectedChatId(chatId);
    navigateTo('chat');
  };

  const go = (next: RouteName) => {
    navigateTo(next);
  };

  const handleNotificationTarget = (n: AppNotification) => {
    if (n.target === 'admin') {
      if (!isStandaloneApp()) onOpenAdminPortal();
      return;
    }
    else if (n.target === 'dashboard') go('dashboard');
    else if (n.target === 'shop') go('profile');
    else if (n.listingId) openListing(n.listingId);
  };

  const isFocusedView = route === 'details' || route === 'chat' || route === 'post';

  return (
    <div className={`app-shell ${isFocusedView ? 'app-shell-focused' : ''}`}>
      <SyncProgressBar active={isSyncingCloud} />
      {/* Student Sidebar (Desktop Preview) */}
      <aside className="sidebar" aria-label="Student navigation">
        <BrandMark onClick={() => go('home')} />
        <div className="divider" style={{ margin: '10px 0' }} />

        <button
          type="button"
          className={`nav-item ${route === 'home' ? 'active' : ''}`}
          onClick={() => go('home')}
        >
          <Home size={18} /> Home
        </button>
        <button
          type="button"
          className={`nav-item ${route === 'search' ? 'active' : ''}`}
          onClick={() => openSearch('')}
        >
          <Search size={18} /> Search
        </button>
        <button
          type="button"
          className={`nav-item ${route === 'favorites' ? 'active' : ''}`}
          onClick={() => go('favorites')}
        >
          <Heart size={18} /> Saved
        </button>
        <button
          type="button"
          className={`nav-item ${route === 'messages' || route === 'chat' ? 'active' : ''}`}
          onClick={() => go('messages')}
        >
          <MessageCircle size={18} /> Messages
          {unreadMessages > 0 && <span className="nav-badge">{unreadMessages}</span>}
        </button>
        <button
          type="button"
          className={`nav-item ${route === 'notifications' ? 'active' : ''}`}
          onClick={() => go('notifications')}
        >
          <Bell size={18} /> Notifications
          {unreadNotifications > 0 && <span className="nav-badge">{unreadNotifications}</span>}
        </button>
        <button
          type="button"
          className={`nav-item ${route === 'dashboard' ? 'active' : ''}`}
          onClick={() => go('dashboard')}
        >
          <Store size={18} /> Seller dashboard
        </button>
        <button
          type="button"
          className={`nav-item ${route === 'profile' || route === 'edit-profile' || route === 'settings' ? 'active' : ''}`}
          onClick={() => go('profile')}
        >
          <UserIcon size={18} /> Profile
        </button>

        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-accent btn-full"
            onClick={() => openPost(null)}
          >
            <Plus size={18} /> Post a listing
          </button>
        </div>

        <div style={{ marginTop: 'auto', paddingTop: 16 }} className="stack-sm">
          <div className="divider" />
          <PWAInstallButton variant="sidebar" />
          <button type="button" className="nav-item" onClick={onOpenAdminPortal}>
            <Monitor size={18} /> Admin Portal (Web)
          </button>
          <button type="button" className="nav-item" onClick={toggle}>
            {resolved === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            {resolved === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-area">
        {route === 'home' && (
          <HomePage
            onOpenListing={openListing}
            onOpenSearch={openSearch}
            onOpenNotifications={() => go('notifications')}
            onOpenProfile={() => go('profile')}
          />
        )}

        {route === 'search' && (
          <SearchPage
            key={searchQuery}
            initialQuery={searchQuery}
            onOpenListing={openListing}
          />
        )}

        {route === 'details' && selectedListingId !== null && (
          <ListingDetailsPage
            listingId={selectedListingId}
            onBack={() => goBack('home')}
            onEdit={(id) => openPost(id)}
            onOpenChat={openChat}
          />
        )}

        {route === 'post' && (
          <PostListingPage
            key={editListingId ?? 'new'}
            editId={editListingId}
            onBack={() => goBack('home')}
            onPublished={(id) => openListing(id)}
          />
        )}

        {route === 'favorites' && (
          <FavoritesPage onOpenListing={openListing} onBrowse={() => go('home')} />
        )}

        {route === 'messages' && <MessagesPage onOpenChat={openChat} />}

        {route === 'chat' && selectedChatId !== null && (
          <ChatPage
            chatId={selectedChatId}
            onBack={() => goBack('messages')}
            onOpenListing={openListing}
          />
        )}

        {route === 'notifications' && (
          <NotificationsPage onOpenTarget={handleNotificationTarget} />
        )}

        {route === 'dashboard' && (
          <SellerDashboardPage
            onOpenListing={openListing}
            onEditListing={(id) => openPost(id)}
          />
        )}

        {route === 'profile' && (
          <ProfilePage
            onOpenListing={openListing}
            onNavigate={(dest) => {
              if (dest === 'admin') onOpenAdminPortal();
              else go(dest);
            }}
          />
        )}

        {route === 'edit-profile' && <EditProfilePage onBack={() => goBack('profile')} />}

        {route === 'settings' && <SettingsPage onBack={() => goBack('profile')} />}
      </main>

      {/* Mobile Bottom Tab Bar — Native Android Style */}
      <nav className="bottom-bar" aria-label="Bottom navigation">
        <button
          type="button"
          className={`tab-btn ${route === 'home' ? 'active' : ''}`}
          onClick={() => go('home')}
        >
          <span className="tab-icon-wrap">
            <Home size={21} strokeWidth={route === 'home' ? 2.4 : 1.9} />
          </span>
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${route === 'search' ? 'active' : ''}`}
          onClick={() => openSearch('')}
        >
          <span className="tab-icon-wrap">
            <Search size={21} strokeWidth={route === 'search' ? 2.4 : 1.9} />
          </span>
          <span>Search</span>
        </button>
        <button
          type="button"
          className="tab-btn tab-btn-post"
          aria-label="Post a listing"
          onClick={() => openPost(null)}
        >
          <span className="tab-fab">
            <Plus size={22} strokeWidth={2.5} />
          </span>
          <span>Sell</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${route === 'messages' || route === 'chat' ? 'active' : ''}`}
          onClick={() => go('messages')}
        >
          <span className="tab-icon-wrap">
            <MessageCircle size={21} strokeWidth={route === 'messages' || route === 'chat' ? 2.4 : 1.9} />
            {unreadMessages > 0 && <span className="tab-dot" />}
          </span>
          <span>Inbox</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${route === 'profile' || route === 'dashboard' || route === 'favorites' || route === 'settings' || route === 'edit-profile' ? 'active' : ''}`}
          onClick={() => go('profile')}
        >
          <span className="tab-icon-wrap">
            <UserIcon
              size={21}
              strokeWidth={
                route === 'profile' || route === 'dashboard' || route === 'favorites' || route === 'settings' || route === 'edit-profile'
                  ? 2.4
                  : 1.9
              }
            />
          </span>
          <span>Profile</span>
        </button>
      </nav>
    </div>
  );
}

function RootRouter() {
  const [standalone, setStandalone] = useState<boolean>(() => isStandaloneApp());
  const [mode, setMode] = useState<'student' | 'admin'>(() =>
    !isStandaloneApp() && isAdminPath() ? 'admin' : 'student',
  );

  useEffect(() => {
    const sync = () => {
      const isPwa = isStandaloneApp();
      setStandalone(isPwa);
      setMode(!isPwa && isAdminPath() ? 'admin' : 'student');
    };
    const mq = window.matchMedia('(display-mode: standalone)');
    sync();
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    mq.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
      mq.removeEventListener?.('change', sync);
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('pwa-standalone', standalone && mode === 'student');
    return () => {
      document.documentElement.classList.remove('pwa-standalone');
    };
  }, [standalone, mode]);

  const openAdminPortal = () => {
    if (isStandaloneApp()) return;
    window.history.pushState({}, '', '/admin');
    setMode('admin');
    window.scrollTo({ top: 0 });
  };

  const openStudentApp = () => {
    window.history.pushState({}, '', '/');
    setMode('student');
    window.scrollTo({ top: 0 });
  };

  if (mode === 'admin' && !standalone) {
    return <AdminPortalApp onExitToStudentApp={openStudentApp} />;
  }

  return <StudentAppShell onOpenAdminPortal={openAdminPortal} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <StoreProvider>
          <ToastProvider>
            <RootRouter />
            <OfflineIndicator />
          </ToastProvider>
        </StoreProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
