import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCheck,
  MessageCircle,
  Search,
  Send,
} from 'lucide-react';
import { CategoryIcon, getCategoryStyle } from '../components/CategoryMeta';
import { useStore } from '../context/StoreContext';
import type { AppNotification } from '../types';
import { formatPeso, formatRelativeDate, isSameDay } from '../utils/helpers';

const QUICK_REPLIES = [
  'Is this still available?',
  'Can we meet at the Main Library Lobby?',
  'I’ll bring exact cash.',
  'Thank you!',
];

export function MessagesPage({
  onOpenChat,
}: {
  onOpenChat: (chatId: number) => void;
}) {
  const { user, chatThreads } = useStore();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chatThreads;
    return chatThreads.filter(
      (t) =>
        t.listingTitle.toLowerCase().includes(q) ||
        t.buyerName.toLowerCase().includes(q) ||
        t.sellerName.toLowerCase().includes(q) ||
        t.lastMessage.toLowerCase().includes(q),
    );
  }, [chatThreads, query]);

  return (
    <div className="container container-narrow stack mobile-page">
      <div>
        <span className="eyebrow">Inbox</span>
        <h1 className="page-title">Messages</h1>
      </div>

      <div className="search-pill">
        <Search size={18} color="var(--text-muted)" />
        <input
          placeholder="Search conversations..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-box">
          <div className="empty-icon">
            <MessageCircle size={24} />
          </div>
          <h3>No messages yet</h3>
          <p style={{ fontSize: 13 }}>Open any listing and tap Message seller to start a chat.</p>
        </div>
      ) : (
        <div className="stack-sm">
          {filtered.map((thread) => {
            const otherName = user?.id === thread.buyerId ? thread.sellerName : thread.buyerName;
            const catStyle = getCategoryStyle(thread.listingCategory);
            return (
              <button
                key={thread.id}
                type="button"
                className="card"
                onClick={() => onOpenChat(thread.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  width: '100%',
                  textAlign: 'left',
                  padding: 14,
                  borderColor: thread.unreadCount > 0 ? 'var(--primary)' : undefined,
                }}
              >
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 12,
                    overflow: 'hidden',
                    background: catStyle.tint,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {thread.listingImage ? (
                    <img
                      src={thread.listingImage}
                      alt={thread.listingTitle}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <CategoryIcon category={thread.listingCategory} size={22} />
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row-between">
                    <strong style={{ fontSize: 14 }}>{otherName}</strong>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {formatRelativeDate(thread.lastMessageAt)}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 500 }}>
                    {thread.listingTitle}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {thread.lastMessage}
                  </div>
                </div>
                {thread.unreadCount > 0 && <span className="unread-dot" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ChatPage({
  chatId,
  onBack,
  onOpenListing,
}: {
  chatId: number;
  onBack: () => void;
  onOpenListing: (listingId: number) => void;
}) {
  const { db, user, sendMessage, markChatRead } = useStore();
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const chat = db.chats.find((c) => c.id === chatId);
  const messages = useMemo(
    () =>
      db.chatMessages
        .filter((m) => m.chatId === chatId)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [db.chatMessages, chatId],
  );

  useEffect(() => {
    markChatRead(chatId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!chat) {
    return (
      <div className="container container-narrow stack">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBack} style={{ width: 'fit-content' }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div className="card empty-box">
          <h3>Conversation not found</h3>
        </div>
      </div>
    );
  }

  const otherName = user?.id === chat.buyerId ? chat.sellerName : chat.buyerName;

  const submit = (body: string) => {
    const res = sendMessage(chat.id, body);
    if (res.ok) setText('');
  };

  return (
    <div className="container container-narrow chat-shell">
      <div className="chat-header">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <strong style={{ display: 'block', fontSize: 16, lineHeight: 1.25 }}>{otherName}</strong>
          <button
            type="button"
            onClick={() => onOpenListing(chat.listingId)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--primary)',
              fontSize: 12.5,
              fontWeight: 500,
              textAlign: 'left',
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'block',
            }}
          >
            {chat.listingTitle} · {formatPeso(chat.listingPrice)}
          </button>
        </div>
      </div>

      <div className="chat-body">
        <div className="chat-messages">
          {messages.length === 0 ? (
            <p style={{ fontSize: 13.5, color: 'var(--text-muted)', textAlign: 'center', margin: 'auto', padding: '0 20px' }}>
              Start the conversation using a quick reply or message below.
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.senderId === user?.id;
              return (
                <div key={m.id} className={`bubble ${mine ? 'mine' : 'theirs'}`}>
                  {m.body}
                  <span className="bubble-time">{formatRelativeDate(m.createdAt)}</span>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        <div className="chat-composer-area">
          <div className="chips-row chat-quick-row">
            {QUICK_REPLIES.map((qr) => (
              <button key={qr} type="button" className="chip" onClick={() => submit(qr)}>
                {qr}
              </button>
            ))}
          </div>

          <form
            className="row"
            style={{ gap: 8 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) submit(text);
            }}
          >
            <input
              className="input"
              style={{ borderRadius: 999 }}
              placeholder="Write a message..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary chat-send-btn"
              disabled={!text.trim()}
              aria-label="Send"
            >
              <Send size={18} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function NotificationsPage({
  onOpenTarget,
}: {
  onOpenTarget: (n: AppNotification) => void;
}) {
  const { userNotifications, unreadNotifications, markNotificationRead, markAllNotificationsRead } =
    useStore();

  const today = new Date();
  const todayItems = userNotifications.filter((n) => isSameDay(new Date(n.createdAt), today));
  const earlierItems = userNotifications.filter((n) => !isSameDay(new Date(n.createdAt), today));

  const renderGroup = (label: string, items: AppNotification[]) => {
    if (!items.length) return null;
    return (
      <div className="stack-sm">
        <span className="eyebrow">{label}</span>
        {items.map((n) => (
          <button
            key={n.id}
            type="button"
            className="card"
            onClick={() => {
              markNotificationRead(n.id);
              onOpenTarget(n);
            }}
            style={{
              width: '100%',
              textAlign: 'left',
              padding: 14,
              borderColor: !n.read ? 'var(--primary)' : undefined,
              background: !n.read ? 'var(--surface-elevated)' : undefined,
            }}
          >
            <div className="row-between">
              <strong style={{ fontSize: 14 }}>
                {n.title}{' '}
                {!n.read && <span style={{ color: 'var(--primary)', fontSize: 12 }}>· New</span>}
              </strong>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {formatRelativeDate(n.createdAt)}
              </span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{n.detail}</p>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="container container-narrow stack-lg">
      <div className="row-between">
        <div>
          <span className="eyebrow">Activity</span>
          <h1 style={{ fontSize: 26, fontWeight: 700 }}>Notifications</h1>
        </div>
        {unreadNotifications > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAllNotificationsRead}>
            <CheckCheck size={15} /> Mark all read
          </button>
        )}
      </div>

      {userNotifications.length === 0 ? (
        <div className="card empty-box">
          <div className="empty-icon">
            <Bell size={24} />
          </div>
          <h3>All caught up</h3>
          <p style={{ fontSize: 13 }}>Reservations, sales, and reviews will appear here.</p>
        </div>
      ) : (
        <div className="stack-lg">
          {renderGroup('Today', todayItems)}
          {renderGroup('Earlier', earlierItems)}
        </div>
      )}
    </div>
  );
}
