import React, { useEffect, useState } from 'react';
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
import { StoreProvider, useStore } from './context/StoreContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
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

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    window.location.hash === '#/admin'
  );
}

function StudentAppShell({ onOpenAdminPortal }: { onOpenAdminPortal: () => void }) {
  const { user, unreadNotifications, unreadMessages } = useStore();
  const { resolved, toggle } = useTheme();

  const [authView, setAuthView] = useState<'welcome' | 'login' | 'signup'>('welcome');
  const [route, setRoute] = useState<RouteName>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedListingId, setSelectedListingId] = useState<number | null>(null);
  const [editListingId, setEditListingId] = useState<number | null>(null);
  const [selectedChatId, setSelectedChatId] = useState<number | null>(null);

  if (!user) {
    if (authView === 'login') {
      return (
        <LoginPage
          onBack={() => setAuthView('welcome')}
          onSignup={() => setAuthView('signup')}
          onSuccess={(role) => {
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
          onBack={() => setAuthView('welcome')}
          onLogin={() => setAuthView('login')}
          onSuccess={() => setRoute('home')}
        />
      );
    }
    return (
      <WelcomePage
        onLogin={() => setAuthView('login')}
        onSignup={() => setAuthView('signup')}
        onOpenAdminPortal={onOpenAdminPortal}
      />
    );
  }

  const openListing = (id: number) => {
    setSelectedListingId(id);
    setRoute('details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSearch = (initial = '') => {
    setSearchQuery(initial);
    setRoute('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPost = (editId: number | null = null) => {
    setEditListingId(editId);
    setRoute('post');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openChat = (chatId: number) => {
    setSelectedChatId(chatId);
    setRoute('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const go = (next: RouteName) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNotificationTarget = (n: AppNotification) => {
    if (n.target === 'admin') onOpenAdminPortal();
    else if (n.target === 'dashboard') go('dashboard');
    else if (n.target === 'shop') go('profile');
    else if (n.listingId) openListing(n.listingId);
  };

  return (
    <div className="app-shell">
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
            onBack={() => go('home')}
            onEdit={(id) => openPost(id)}
            onOpenChat={openChat}
          />
        )}

        {route === 'post' && (
          <PostListingPage
            key={editListingId ?? 'new'}
            editId={editListingId}
            onBack={() => go('home')}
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
            onBack={() => go('messages')}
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

        {route === 'edit-profile' && <EditProfilePage onBack={() => go('profile')} />}

        {route === 'settings' && <SettingsPage onBack={() => go('profile')} />}
      </main>

      {/* Mobile Bottom Tab Bar — 100% Student Only */}
      <nav className="bottom-bar" aria-label="Bottom navigation">
        <button
          type="button"
          className={`tab-btn ${route === 'home' ? 'active' : ''}`}
          onClick={() => go('home')}
        >
          <Home size={20} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`tab-btn ${route === 'search' ? 'active' : ''}`}
          onClick={() => openSearch('')}
        >
          <Search size={20} />
          <span>Search</span>
        </button>
        <button
          type="button"
          className="tab-fab"
          aria-label="Post a listing"
          onClick={() => openPost(null)}
        >
          <Plus size={24} />
        </button>
        <button
          type="button"
          className={`tab-btn ${route === 'messages' || route === 'chat' ? 'active' : ''}`}
          onClick={() => go('messages')}
        >
          <MessageCircle size={20} />
          <span>Inbox</span>
          {unreadMessages > 0 && <span className="tab-dot" />}
        </button>
        <button
          type="button"
          className={`tab-btn ${route === 'profile' || route === 'dashboard' || route === 'favorites' || route === 'settings' || route === 'edit-profile' ? 'active' : ''}`}
          onClick={() => go('profile')}
        >
          <UserIcon size={20} />
          <span>Profile</span>
        </button>
      </nav>
    </div>
  );
}

function RootRouter() {
  const [mode, setMode] = useState<'student' | 'admin'>(() =>
    isAdminPath() ? 'admin' : 'student',
  );

  useEffect(() => {
    const sync = () => setMode(isAdminPath() ? 'admin' : 'student');
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const openAdminPortal = () => {
    window.history.pushState({}, '', '/admin');
    setMode('admin');
    window.scrollTo({ top: 0 });
  };

  const openStudentApp = () => {
    window.history.pushState({}, '', '/');
    setMode('student');
    window.scrollTo({ top: 0 });
  };

  if (mode === 'admin') {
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
