import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import seedData from '../data/seed.json';
import {
  auth,
  cloudCreateChat,
  cloudCreateListing,
  cloudCreateNotification,
  cloudCreateReport,
  cloudCreateReservation,
  cloudCreateReview,
  cloudDeleteListing,
  cloudMarkMessageRead,
  cloudMarkNotificationRead,
  cloudResolveReport,
  cloudSaveFavorites,
  cloudSeedSampleListings,
  cloudSendMessage,
  cloudUpdateListing,
  cloudUpdateReservationStatus,
  db as firestoreDb,
  getCloudPrivateInfo,
  getCloudUserProfile,
  googleProvider,
  listCloudStudents,
  makeDocId,
  mapChatDoc,
  mapChatMessageDoc,
  mapListingDoc,
  mapNotificationDoc,
  mapReportDoc,
  mapReservationDoc,
  mapReviewDoc,
  OperationType,
  handleFirestoreError,
  stableNumericId,
  studentGoogleProvider,
  syncGoogleUserProfile,
  VERIFIED_ADMIN_EMAILS,
} from '../lib/firebase';
import type {
  AppNotification,
  Category,
  Chat,
  ChatMessage,
  ChatThread,
  Condition,
  ImageSource,
  Listing,
  ListingReport,
  ListingStatus,
  NotificationTarget,
  NotificationTone,
  ReportReason,
  Reservation,
  Review,
  ReviewTag,
  SeedDatabase,
  StoredUser,
  User,
} from '../types';
import { isDorsuEmail, validatePassword } from '../utils/helpers';

const DB_KEY = 'unisell.web.db.v1';
const SESSION_KEY = 'unisell.session';
const FAVORITES_KEY = 'unisell.favorites';
const PENDING_SIGNUPS_KEY = 'unisell.pendingSignups.v1';

interface PendingSignupProfile {
  name: string;
  email: string;
  studentId: string;
  course: string;
  yearLevel: string;
  createdAt: string;
}

function loadPendingSignups(): Record<string, PendingSignupProfile> {
  try {
    const raw = localStorage.getItem(PENDING_SIGNUPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, PendingSignupProfile>;
    }
  } catch {
    // ignore
  }
  return {};
}

function savePendingSignups(map: Record<string, PendingSignupProfile>) {
  try {
    localStorage.setItem(PENDING_SIGNUPS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function toSafeUser(u: StoredUser): User {
  const { password: _password, ...safe } = u;
  void _password;
  return safe;
}

const ADMIN_ACCOUNT: StoredUser = {
  id: 99,
  name: 'UniSell Admin',
  email: 'admin@dorsu.edu.ph',
  password: 'unisell123',
  course: 'OSA',
  yearLevel: 'Admin',
  studentId: 'ADMIN-01',
  role: 'admin',
  photo: null,
};

function ensureSeedDefaults(db: SeedDatabase): SeedDatabase {
  const hasAdmin = db.users.some((u) => u.email.toLowerCase() === ADMIN_ACCOUNT.email);
  const users = hasAdmin
    ? db.users.map((u) =>
        u.email.toLowerCase() === ADMIN_ACCOUNT.email
          ? { ...u, role: 'admin' as const }
          : { ...u, role: u.role ?? ('student' as const) },
      )
    : [...db.users.map((u) => ({ ...u, role: u.role ?? ('student' as const) })), ADMIN_ACCOUNT];

  const listings: Listing[] = db.listings.map((l) => ({
    ...l,
    approvalStatus: l.approvalStatus ?? ('approved' as const),
  }));

  const reports = Array.isArray(db.reports) ? db.reports : [];

  return { ...db, users, listings, reports };
}

function loadDb(): SeedDatabase {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SeedDatabase;
      if (parsed && Array.isArray(parsed.listings) && Array.isArray(parsed.users)) {
        return ensureSeedDefaults(parsed);
      }
    }
  } catch {
    // ignore corrupt storage
  }
  return ensureSeedDefaults(structuredClone(seedData) as SeedDatabase);
}

function loadFavorites(): number[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr.filter((n): n is number => typeof n === 'number');
    }
  } catch {
    // ignore
  }
  return [];
}

function loadSessionUser(db: SeedDatabase): User | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as User;
      if (parsed.uid) return parsed;
      const found = db.users.find((u) => u.id === parsed.id);
      return found ? toSafeUser(found) : null;
    }
  } catch {
    // ignore
  }
  return null;
}

function nextId(items: { id: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}

function mergeByDocId<T extends { docId?: string; id: number }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of a) map.set(item.docId ?? String(item.id), item);
  for (const item of b) map.set(item.docId ?? String(item.id), item);
  return Array.from(map.values());
}

export interface NewListingPayload {
  title: string;
  description: string;
  price: number;
  category: Category;
  condition: Condition;
  meetupSpot: string;
  images: string[];
  imageSources: ImageSource[];
  imageType?: 'sample' | 'camera' | null;
}

interface StoreContextValue {
  db: SeedDatabase;
  user: User | null;
  favorites: number[];
  unreadNotifications: number;
  unreadMessages: number;
  pendingApprovalCount: number;
  openReportsCount: number;
  chatThreads: ChatThread[];
  userNotifications: AppNotification[];
  isCloudConnected: boolean;
  isCloudSession: boolean;
  isSyncingCloud: boolean;
  cloudReady: boolean;

  login: (
    email: string,
    password: string,
    options?: { studentOnly?: boolean },
  ) => { ok: true; user: User } | { ok: false; error: string };
  loginWithGoogle: (options?: {
    adminOnly?: boolean;
    linkLocalAccount?: boolean;
  }) => Promise<
    | { ok: true; user: User }
    | { ok: false; error: string; needsSignup?: boolean; email?: string }
  >;
  signup: (input: {
    name: string;
    email: string;
    password: string;
    course: string;
    yearLevel: string;
    studentId?: string;
  }) =>
    | { ok: true; user: User }
    | {
        ok: false;
        error: string;
        alreadyRegistered?: boolean;
        pendingGoogleSync?: boolean;
        email?: string;
      };
  logout: () => void;
  authReady: boolean;
  refreshCloudStudents: () => Promise<void>;
  seedSampleCatalog: () => Promise<{ ok: true; count: number } | { ok: false; error: string }>;

  updateProfile: (input: {
    name: string;
    course: string;
    yearLevel: string;
    photo?: string | null;
  }) => { ok: true } | { ok: false; error: string };
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => { ok: true } | { ok: false; error: string };
  resetPassword: (
    email: string,
    studentId: string,
    newPassword: string,
  ) => { ok: true } | { ok: false; error: string };

  toggleFavorite: (listingId: number) => void;
  createListing: (
    payload: NewListingPayload,
  ) => { ok: true; listing: Listing } | { ok: false; error: string };
  updateListing: (
    id: number,
    payload: NewListingPayload,
  ) => { ok: true; listing: Listing } | { ok: false; error: string };
  setListingStatus: (
    id: number,
    status: ListingStatus,
  ) => { ok: true } | { ok: false; error: string };
  approveListing: (id: number) => { ok: true } | { ok: false; error: string };
  declineListing: (id: number, reason: string) => { ok: true } | { ok: false; error: string };
  deleteListing: (id: number) => { ok: true } | { ok: false; error: string };
  deleteAllSold: () => number;

  createReservation: (input: {
    listingId: number;
    meetupSpot: string;
    meetupAt: string;
    note?: string;
  }) => { ok: true; reservation: Reservation } | { ok: false; error: string };
  updateReservationStatus: (
    reservationId: number,
    status: 'accepted' | 'declined' | 'cancelled' | 'completed',
  ) => { ok: true } | { ok: false; error: string };

  markNotificationRead: (id: number) => void;
  markAllNotificationsRead: () => void;

  getOrCreateChat: (
    listingId: number,
  ) => { ok: true; chat: Chat } | { ok: false; error: string };
  sendMessage: (
    chatId: number,
    body: string,
  ) => { ok: true; message: ChatMessage } | { ok: false; error: string };
  markChatRead: (chatId: number) => void;

  submitReview: (input: {
    listingId: number;
    reservationId: number;
    rating: number;
    tags: ReviewTag[];
    comment: string;
  }) => { ok: true; review: Review } | { ok: false; error: string };

  createReport: (input: {
    listingId: number;
    reason: ReportReason;
    details: string;
  }) => { ok: true; report: ListingReport } | { ok: false; error: string };
  resolveReport: (
    reportId: number,
    status: 'resolved' | 'dismissed',
    adminNote?: string,
  ) => { ok: true } | { ok: false; error: string };

  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [localDb, setLocalDb] = useState<SeedDatabase>(() => loadDb());
  const [user, setUser] = useState<User | null>(() => loadSessionUser(loadDb()));
  const [favorites, setFavorites] = useState<number[]>(() => loadFavorites());
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [cloudReady, setCloudReady] = useState(false);

  // Live Firestore collections (used when authenticated with Firebase Auth)
  const [cloudUsers, setCloudUsers] = useState<StoredUser[]>([]);
  const [cloudListings, setCloudListings] = useState<Listing[]>([]);
  const [cloudReservations, setCloudReservations] = useState<Reservation[]>([]);
  const [cloudChats, setCloudChats] = useState<Chat[]>([]);
  const [cloudChatMessages, setCloudChatMessages] = useState<Record<string, ChatMessage[]>>({});
  const [cloudNotifications, setCloudNotifications] = useState<AppNotification[]>([]);
  const [cloudReviews, setCloudReviews] = useState<Review[]>([]);
  const [cloudReports, setCloudReports] = useState<ListingReport[]>([]);

  const msgListenersRef = useRef<Map<string, Unsubscribe>>(new Map());
  const pendingChatCreatesRef = useRef<Map<string, Promise<void>>>(new Map());
  const googleLoginInFlightRef = useRef(false);
  const userRef = useRef<User | null>(user);
  userRef.current = user;

  const persistSession = useCallback((u: User | null) => {
    userRef.current = u;
    setUser(u);
    try {
      if (u) localStorage.setItem(SESSION_KEY, JSON.stringify(u));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Track Firebase Auth readiness and hydrate returning cloud users seamlessly on Web & Android
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUid(fbUser?.uid ?? null);
      // Let active Google popup login finish its own validation & profile sync without racing
      if (googleLoginInFlightRef.current) {
        setAuthReady(true);
        return;
      }
      if (fbUser && fbUser.email) {
        const normalized = fbUser.email.trim().toLowerCase();
        const isAdminEmail = VERIFIED_ADMIN_EMAILS.includes(normalized);
        const alreadyMatchesSession = userRef.current?.uid === fbUser.uid;
        // Unblock Firestore listeners immediately when the saved session matches so IndexedDB cache renders on refresh without delay
        if (alreadyMatchesSession) {
          setAuthReady(true);
        }
        try {
          const profile = await getCloudUserProfile(fbUser.uid);
          if (profile && !googleLoginInFlightRef.current) {
            const priv = await getCloudPrivateInfo(fbUser.uid).catch(() => null);
            const restored: User = {
              id: stableNumericId(fbUser.uid),
              uid: fbUser.uid,
              name: profile.displayName,
              email: priv?.email || normalized,
              course: profile.course,
              yearLevel: profile.yearLevel,
              studentId: priv?.studentId,
              role: isAdminEmail ? 'admin' : 'student',
              photo: profile.photoURL ?? fbUser.photoURL ?? null,
            };
            persistSession(restored);
          }
        } catch {
          // profile lookup skipped if rules reject
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [persistSession]);

  // Persist local fallback DB (never overwrite with cloud data)
  useEffect(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(localDb));
    } catch {
      // ignore quota errors
    }
  }, [localDb]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const isCloudSession = Boolean(user?.uid);
  const isCloudConnected = Boolean(authReady && firebaseUid && user?.uid && user.uid === firebaseUid);
  const isSyncingCloud = Boolean(user?.uid && (!authReady || (isCloudConnected && !cloudReady)));

  const refreshCloudStudents = useCallback(async () => {
    if (!isCloudConnected || user?.role !== 'admin') return;
    try {
      const students = await listCloudStudents();
      setCloudUsers(students);
    } catch {
      // structured error already logged
    }
  }, [isCloudConnected, user?.role]);

  // Real-time Firestore listeners so Web, Android PWA, and Admin Portal stay 100% synced
  useEffect(() => {
    if (!isCloudConnected || !firebaseUid) {
      setCloudReady(false);
      return;
    }

    const isAdmin = user?.role === 'admin';
    const unsubs: Unsubscribe[] = [];
    let listingsPartA: Listing[] = [];
    let listingsPartB: Listing[] = [];
    let resPartA: Reservation[] = [];
    let resPartB: Reservation[] = [];
    let chatsPartA: Chat[] = [];
    let chatsPartB: Chat[] = [];

    const onErr = (path: string) => (error: unknown) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // logged cleanly; avoid crashing UI tree
      }
    };

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'listings'), limit(200)),
          (snap) => {
            setCloudListings(snap.docs.map((d) => mapListingDoc(d.id, d.data())));
            setCloudReady(true);
          },
          onErr('listings'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'reservations'), limit(200)),
          (snap) => setCloudReservations(snap.docs.map((d) => mapReservationDoc(d.id, d.data()))),
          onErr('reservations'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'chats'), limit(200)),
          (snap) => setCloudChats(snap.docs.map((d) => mapChatDoc(d.id, d.data()))),
          onErr('chats'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'reports'), limit(200)),
          (snap) => setCloudReports(snap.docs.map((d) => mapReportDoc(d.id, d.data()))),
          onErr('reports'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'userProfiles'), limit(200)),
          () => {
            void refreshCloudStudents();
          },
          onErr('userProfiles'),
        ),
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'listings'), where('approvalStatus', '==', 'approved'), limit(150)),
          (snap) => {
            listingsPartA = snap.docs.map((d) => mapListingDoc(d.id, d.data()));
            setCloudListings(mergeByDocId(listingsPartA, listingsPartB));
            setCloudReady(true);
          },
          onErr('listings'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'listings'), where('sellerUid', '==', firebaseUid), limit(100)),
          (snap) => {
            listingsPartB = snap.docs.map((d) => mapListingDoc(d.id, d.data()));
            setCloudListings(mergeByDocId(listingsPartA, listingsPartB));
          },
          onErr('listings'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'reservations'), where('buyerUid', '==', firebaseUid), limit(100)),
          (snap) => {
            resPartA = snap.docs.map((d) => mapReservationDoc(d.id, d.data()));
            setCloudReservations(mergeByDocId(resPartA, resPartB));
          },
          onErr('reservations'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'reservations'), where('sellerUid', '==', firebaseUid), limit(100)),
          (snap) => {
            resPartB = snap.docs.map((d) => mapReservationDoc(d.id, d.data()));
            setCloudReservations(mergeByDocId(resPartA, resPartB));
          },
          onErr('reservations'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'chats'), where('buyerUid', '==', firebaseUid), limit(50)),
          (snap) => {
            chatsPartA = snap.docs.map((d) => mapChatDoc(d.id, d.data()));
            setCloudChats(mergeByDocId(chatsPartA, chatsPartB));
          },
          onErr('chats'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'chats'), where('sellerUid', '==', firebaseUid), limit(50)),
          (snap) => {
            chatsPartB = snap.docs.map((d) => mapChatDoc(d.id, d.data()));
            setCloudChats(mergeByDocId(chatsPartA, chatsPartB));
          },
          onErr('chats'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(firestoreDb, 'reports'), where('reporterUid', '==', firebaseUid), limit(50)),
          (snap) => setCloudReports(snap.docs.map((d) => mapReportDoc(d.id, d.data()))),
          onErr('reports'),
        ),
      );
    }

    unsubs.push(
      onSnapshot(
        query(collection(firestoreDb, 'notifications'), where('userUid', '==', firebaseUid), limit(100)),
        (snap) => setCloudNotifications(snap.docs.map((d) => mapNotificationDoc(d.id, d.data()))),
        onErr('notifications'),
      ),
    );
    unsubs.push(
      onSnapshot(
        query(collection(firestoreDb, 'reviews'), where('rating', '>=', 1), limit(150)),
        (snap) => setCloudReviews(snap.docs.map((d) => mapReviewDoc(d.id, d.data()))),
        onErr('reviews'),
      ),
    );
    unsubs.push(
      onSnapshot(
        doc(firestoreDb, 'users', firebaseUid, 'private', 'favorites'),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data()?.listingIds;
            if (Array.isArray(raw)) {
              const ids = raw.filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
              setFavorites(ids);
            }
          }
        },
        onErr(`users/${firebaseUid}/private/favorites`),
      ),
    );

    const activeMsgListeners = msgListenersRef.current;

    return () => {
      for (const unsub of unsubs) unsub();
      for (const unsub of activeMsgListeners.values()) unsub();
      activeMsgListeners.clear();
      setCloudChatMessages({});
    };
  }, [isCloudConnected, firebaseUid, user?.role, refreshCloudStudents]);

  // Subscribe to messages for the user's active chats (bounded to 15 most recent)
  useEffect(() => {
    if (!isCloudConnected || !firebaseUid) return;
    const recent = [...cloudChats]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, 15);
    const wantedIds = new Set(recent.map((c) => c.docId).filter((id): id is string => Boolean(id)));
    const listeners = msgListenersRef.current;

    for (const [chatDocId, unsub] of listeners.entries()) {
      if (!wantedIds.has(chatDocId)) {
        unsub();
        listeners.delete(chatDocId);
      }
    }

    for (const chatDocId of wantedIds) {
      if (listeners.has(chatDocId)) continue;
      const unsub = onSnapshot(
        query(collection(firestoreDb, 'chats', chatDocId, 'messages'), limit(100)),
        (snap) => {
          const rows = snap.docs.map((d) => mapChatMessageDoc(d.id, d.data()));
          setCloudChatMessages((prev) => ({ ...prev, [chatDocId]: rows }));
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, `chats/${chatDocId}/messages`);
          } catch {
            // logged cleanly
          }
        },
      );
      listeners.set(chatDocId, unsub);
    }
  }, [isCloudConnected, firebaseUid, cloudChats]);

  // Active DB exposed to all pages: live Firestore when connected.
  // NEVER fall back to old seed demo items for a cloud account during refresh hydration.
  const db: SeedDatabase = useMemo(() => {
    if (!isCloudConnected) {
      if (isCloudSession) {
        return {
          users: user ? [{ ...user, password: '' }] : [],
          categories: localDb.categories,
          listings: [],
          reservations: [],
          notifications: [],
          reviews: [],
          chats: [],
          chatMessages: [],
          reports: [],
        };
      }
      return localDb;
    }
    const flattenedMessages = Object.values(cloudChatMessages).flat();
    return {
      users: cloudUsers.length > 0 ? cloudUsers : user ? [{ ...user, password: '' }] : [],
      categories: localDb.categories,
      listings: cloudListings,
      reservations: cloudReservations,
      notifications: cloudNotifications,
      reviews: cloudReviews,
      chats: cloudChats,
      chatMessages: flattenedMessages,
      reports: cloudReports,
    };
  }, [
    isCloudConnected,
    isCloudSession,
    localDb,
    cloudUsers,
    cloudListings,
    cloudReservations,
    cloudNotifications,
    cloudReviews,
    cloudChats,
    cloudChatMessages,
    cloudReports,
    user,
  ]);

  const pushLocalNotification = useCallback(
    (
      draft: SeedDatabase,
      payload: {
        userId: number;
        title: string;
        detail: string;
        tone: NotificationTone;
        target: NotificationTarget;
        listingId?: number | null;
        reservationId?: number | null;
      },
    ): AppNotification[] => {
      const item: AppNotification = {
        id: nextId(draft.notifications),
        userId: payload.userId,
        title: payload.title,
        detail: payload.detail,
        tone: payload.tone,
        target: payload.target,
        listingId: payload.listingId ?? null,
        reservationId: payload.reservationId ?? null,
        createdAt: new Date().toISOString(),
        read: false,
      };
      return [item, ...draft.notifications];
    },
    [],
  );

  const sendCloudNotification = useCallback(
    (payload: {
      userUid: string;
      userId: number;
      title: string;
      detail: string;
      tone: NotificationTone;
      target: NotificationTarget;
      listingId?: number | null;
      reservationId?: number | null;
    }) => {
      if (!isCloudConnected) return;
      const docId = makeDocId('ntf');
      const n: AppNotification = {
        id: stableNumericId(docId),
        docId,
        userId: payload.userId,
        userUid: payload.userUid,
        title: payload.title,
        detail: payload.detail,
        tone: payload.tone,
        target: payload.target,
        listingId: payload.listingId ?? null,
        reservationId: payload.reservationId ?? null,
        createdAt: new Date().toISOString(),
        read: false,
      };
      void cloudCreateNotification(n).catch(() => {});
    },
    [isCloudConnected],
  );

  const login: StoreContextValue['login'] = (email, password, options) => {
    const normalized = email.trim().toLowerCase();
    if (!isDorsuEmail(normalized)) {
      return { ok: false, error: 'Use your official @dorsu.edu.ph email.' };
    }
    const found = localDb.users.find((u) => u.email.toLowerCase() === normalized);
    if (!found) {
      return {
        ok: false,
        error:
          'No local password found for this email. If you already registered with Google, tap Log in with Google below.',
      };
    }
    if (found.password !== password) {
      return {
        ok: false,
        error: found.password
          ? 'Incorrect email or password.'
          : 'This account signs in with Google. Tap Log in with Google below.',
      };
    }
    if (options?.studentOnly && found.role === 'admin') {
      return {
        ok: false,
        error: 'Student accounts only in the mobile app. Use the Admin Portal on desktop web.',
      };
    }
    const safe = toSafeUser(found);
    persistSession(safe);
    return { ok: true, user: safe };
  };

  const signup: StoreContextValue['signup'] = (input) => {
    const normalized = input.email.trim().toLowerCase();
    const cleanedId = (input.studentId ?? '').trim().toUpperCase();
    if (!isDorsuEmail(normalized)) {
      return { ok: false, error: 'Use your official @dorsu.edu.ph email.' };
    }
    if (!cleanedId) {
      return { ok: false, error: 'Enter your student ID number.' };
    }
    const pendingMap = loadPendingSignups();
    if (localDb.users.some((u) => u.email.toLowerCase() === normalized)) {
      const pendingGoogleSync = Boolean(pendingMap[normalized]);
      return {
        ok: false,
        alreadyRegistered: true,
        pendingGoogleSync,
        email: normalized,
        error: pendingGoogleSync
          ? 'This email is already registered. Tap Log in with Google to finish syncing your account.'
          : 'This email is already registered. You can sign in directly with Google.',
      };
    }
    if (localDb.users.some((u) => (u.studentId ?? '').trim().toUpperCase() === cleanedId)) {
      return { ok: false, error: 'This student ID number is already registered.' };
    }
    const newUser: StoredUser = {
      id: nextId(localDb.users),
      name: input.name.trim(),
      email: normalized,
      password: input.password,
      course: input.course,
      yearLevel: input.yearLevel,
      studentId: cleanedId,
      role: 'student',
      photo: null,
    };
    setLocalDb((prev) => ({ ...prev, users: [...prev.users, newUser] }));

    // Save pending registration so Google Sign-In on Log In writes it straight to Firestore
    pendingMap[normalized] = {
      name: newUser.name,
      email: normalized,
      studentId: cleanedId,
      course: newUser.course,
      yearLevel: newUser.yearLevel,
      createdAt: new Date().toISOString(),
    };
    savePendingSignups(pendingMap);

    const safe = toSafeUser(newUser);
    return { ok: true, user: safe };
  };

  const loginWithGoogle: StoreContextValue['loginWithGoogle'] = async (options) => {
    googleLoginInFlightRef.current = true;
    try {
      const provider = options?.adminOnly ? googleProvider : studentGoogleProvider;
      const cred = await signInWithPopup(auth, provider);
      const fbUser = cred.user;
      const normalized = (fbUser.email ?? '').trim().toLowerCase();
      if (!normalized) {
        await signOut(auth).catch(() => {});
        return { ok: false, error: 'Google account did not return an email address.' };
      }

      const isAdminEmail = VERIFIED_ADMIN_EMAILS.includes(normalized);
      if (options?.adminOnly) {
        if (!isAdminEmail) {
          await signOut(auth).catch(() => {});
          return {
            ok: false,
            error: 'This Google account is not authorized for the Admin Console.',
          };
        }
      } else if (!isDorsuEmail(normalized)) {
        await signOut(auth).catch(() => {});
        return {
          ok: false,
          error:
            'Only official @dorsu.edu.ph student emails can open UniSell. Please sign in with your DOrSU Google account.',
        };
      }

      // Check Firestore on the SERVER first so already-registered students always sign in seamlessly on Web & Android
      let cloudProfile: Awaited<ReturnType<typeof getCloudUserProfile>> = null;
      let cloudCheckFailed = false;
      try {
        cloudProfile = await getCloudUserProfile(fbUser.uid, { serverFirst: true });
      } catch {
        cloudCheckFailed = true;
      }

      const cloudPrivate = cloudProfile
        ? await getCloudPrivateInfo(fbUser.uid, { serverFirst: true }).catch(() => null)
        : null;

      const pendingMap = loadPendingSignups();
      const pending = pendingMap[normalized];
      const localExisting = localDb.users.find((u) => u.email.toLowerCase() === normalized);

      // Don't falsely ask an already-registered student to sign up if the server check had a network error
      if (!options?.adminOnly && cloudCheckFailed && !pending && !localExisting && !options?.linkLocalAccount) {
        await signOut(auth).catch(() => {});
        return {
          ok: false,
          error: 'Could not verify your account right now. Please check your connection and try again.',
        };
      }

      // First-time student MUST create an account first before logging in with Google
      if (!options?.adminOnly && !cloudProfile && !pending && !localExisting && !options?.linkLocalAccount) {
        await signOut(auth).catch(() => {});
        return {
          ok: false,
          needsSignup: true,
          email: normalized,
          error:
            'No UniSell account found for this email yet. Create an account first, then log in with Google.',
        };
      }

      const role: 'student' | 'admin' = options?.adminOnly && isAdminEmail ? 'admin' : 'student';
      const displayName =
        pending?.name ||
        cloudProfile?.displayName ||
        localExisting?.name ||
        fbUser.displayName?.trim() ||
        normalized.split('@')[0];
      const course =
        pending?.course ||
        cloudProfile?.course ||
        localExisting?.course ||
        (role === 'admin' ? 'OSA' : 'BSIT');
      const yearLevel =
        pending?.yearLevel ||
        cloudProfile?.yearLevel ||
        localExisting?.yearLevel ||
        (role === 'admin' ? 'Admin' : '1st Year');
      const studentId =
        pending?.studentId ||
        cloudPrivate?.studentId ||
        localExisting?.studentId ||
        (role === 'admin' ? 'ADMIN-01' : undefined);
      const photo = fbUser.photoURL ?? cloudProfile?.photoURL ?? localExisting?.photo ?? null;

      // Save/sync profile to Firestore (uses updateDoc for existing profiles and skips no-op writes)
      await syncGoogleUserProfile(fbUser, {
        displayName,
        course,
        yearLevel,
        studentId,
      });

      if (pending) {
        delete pendingMap[normalized];
        savePendingSignups(pendingMap);
      }

      const safe: User = {
        id: stableNumericId(fbUser.uid),
        uid: fbUser.uid,
        name: displayName,
        email: normalized,
        course,
        yearLevel,
        studentId,
        role,
        photo,
      };

      // Also mirror into local users list for smooth offline viewing
      setLocalDb((prev) => {
        const exists = prev.users.some((u) => u.email.toLowerCase() === normalized);
        if (exists) {
          return {
            ...prev,
            users: prev.users.map((u) =>
              u.email.toLowerCase() === normalized
                ? { ...u, name: displayName, course, yearLevel, studentId, uid: fbUser.uid, photo, role }
                : u,
            ),
          };
        }
        return {
          ...prev,
          users: [...prev.users, { ...safe, password: '' }],
        };
      });

      setFirebaseUid(fbUser.uid);
      persistSession(safe);
      return { ok: true, user: safe };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, error: 'Google sign-in was cancelled.' };
      }
      if (code === 'auth/popup-blocked') {
        return { ok: false, error: 'Pop-up was blocked. Allow pop-ups for this site and try again.' };
      }
      if (code === 'auth/unauthorized-domain') {
        return { ok: false, error: 'This domain is not yet authorized in Firebase Authentication.' };
      }
      return { ok: false, error: 'Could not sign in with Google. Please try again.' };
    } finally {
      googleLoginInFlightRef.current = false;
    }
  };

  const logout = () => {
    setFirebaseUid(null);
    setCloudReady(false);
    setCloudUsers([]);
    setCloudListings([]);
    setCloudReservations([]);
    setCloudChats([]);
    setCloudChatMessages({});
    setCloudNotifications([]);
    setCloudReviews([]);
    setCloudReports([]);
    persistSession(null);
    void signOut(auth).catch(() => {});
  };

  const seedSampleCatalog: StoreContextValue['seedSampleCatalog'] = async () => {
    if (!isCloudConnected || !user?.uid || user.role !== 'admin') {
      return { ok: false, error: 'Sign in as admin with Google to load sample listings.' };
    }
    try {
      const samples = (structuredClone(seedData) as SeedDatabase).listings;
      const count = await cloudSeedSampleListings(user.uid, user.id, samples);
      return { ok: true, count };
    } catch {
      return { ok: false, error: 'Could not load sample listings.' };
    }
  };

  const updateProfile: StoreContextValue['updateProfile'] = (input) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const updatedUser: User = {
      ...user,
      name: input.name.trim(),
      course: input.course,
      yearLevel: input.yearLevel,
      photo: input.photo === undefined ? user.photo : input.photo,
    };
    if (isCloudConnected && auth.currentUser) {
      void syncGoogleUserProfile(auth.currentUser, {
        displayName: updatedUser.name,
        course: updatedUser.course,
        yearLevel: updatedUser.yearLevel,
        studentId: updatedUser.studentId,
      }).catch(() => {});
      for (const l of cloudListings) {
        if (l.sellerUid === user.uid && l.docId) {
          void cloudUpdateListing(l.docId, {
            sellerName: updatedUser.name,
            sellerCourse: updatedUser.course,
            sellerYearLevel: updatedUser.yearLevel,
          }).catch(() => {});
        }
      }
    } else {
      setLocalDb((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === user.id ? { ...u, ...updatedUser } : u)),
        listings: prev.listings.map((l) =>
          l.sellerId === user.id
            ? {
                ...l,
                sellerName: updatedUser.name,
                sellerCourse: updatedUser.course,
                sellerYearLevel: updatedUser.yearLevel,
              }
            : l,
        ),
      }));
    }
    persistSession(updatedUser);
    return { ok: true };
  };

  const changePassword: StoreContextValue['changePassword'] = (currentPassword, newPassword) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const found = localDb.users.find((u) => u.email.toLowerCase() === user.email.toLowerCase());
    if (!found || found.password !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    setLocalDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === found.id ? { ...u, password: newPassword } : u)),
    }));
    return { ok: true };
  };

  const resetPassword: StoreContextValue['resetPassword'] = (email, studentId, newPassword) => {
    const normalized = email.trim().toLowerCase();
    const cleanedId = studentId.trim().toUpperCase();
    if (!isDorsuEmail(normalized)) {
      return { ok: false, error: 'Use your official @dorsu.edu.ph email.' };
    }
    const found = localDb.users.find(
      (u) =>
        u.role !== 'admin' &&
        u.email.toLowerCase() === normalized &&
        (u.studentId ?? '').trim().toUpperCase() === cleanedId,
    );
    if (!found) {
      return {
        ok: false,
        error: 'We could not find a matching student account for that email and Student ID number.',
      };
    }
    const pwErr = validatePassword(newPassword);
    if (pwErr) return { ok: false, error: pwErr };
    setLocalDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === found.id ? { ...u, password: newPassword } : u)),
    }));
    return { ok: true };
  };

  const toggleFavorite = (listingId: number) => {
    setFavorites((prev) => {
      const next = prev.includes(listingId)
        ? prev.filter((id) => id !== listingId)
        : [...prev, listingId];
      if (isCloudConnected && user?.uid) {
        void cloudSaveFavorites(user.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const createListing: StoreContextValue['createListing'] = (payload) => {
    if (!user) return { ok: false, error: 'Sign in to post a listing.' };
    const now = new Date().toISOString();
    const isAdmin = user.role === 'admin';
    const docId = isCloudConnected ? makeDocId('lst') : undefined;
    const numericId = docId ? stableNumericId(docId) : nextId(localDb.listings);
    const created: Listing = {
      id: numericId,
      docId,
      title: payload.title.trim(),
      description: payload.description.trim(),
      price: Math.round(payload.price),
      category: payload.category,
      condition: payload.condition,
      status: 'available',
      approvalStatus: isAdmin ? 'approved' : 'pending',
      image: payload.images[0] ?? null,
      images: payload.images,
      imageSources: payload.imageSources,
      imageType: payload.imageType ?? null,
      sellerId: user.id,
      sellerUid: user.uid,
      sellerName: user.name,
      sellerCourse: user.course,
      sellerYearLevel: user.yearLevel,
      meetupSpot: payload.meetupSpot,
      createdAt: now,
      updatedAt: now,
    };

    if (isCloudConnected) {
      setCloudListings((prev) => [created, ...prev]);
      void cloudCreateListing(created).catch(() => {});
    } else {
      setLocalDb((prev) => {
        let notifications = prev.notifications;
        if (!isAdmin) {
          const admins = prev.users.filter((u) => u.role === 'admin');
          for (const admin of admins) {
            notifications = pushLocalNotification({ ...prev, notifications }, {
              userId: admin.id,
              title: 'New listing awaiting approval',
              detail: `${user.name} submitted “${created.title}” for review.`,
              tone: 'amber',
              target: 'admin',
              listingId: created.id,
            });
          }
        }
        return {
          ...prev,
          listings: [created, ...prev.listings],
          notifications,
        };
      });
    }
    return { ok: true, listing: created };
  };

  const updateListing: StoreContextValue['updateListing'] = (id, payload) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const existing = db.listings.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Listing not found.' };
    if (existing.sellerId !== user.id && user.role !== 'admin') {
      return { ok: false, error: 'You can only edit your own listings.' };
    }
    const resubmitting = existing.approvalStatus === 'declined' && user.role !== 'admin';
    const updated: Listing = {
      ...existing,
      title: payload.title.trim(),
      description: payload.description.trim(),
      price: Math.round(payload.price),
      category: payload.category,
      condition: payload.condition,
      meetupSpot: payload.meetupSpot,
      image: payload.images[0] ?? null,
      images: payload.images,
      imageSources: payload.imageSources,
      imageType: payload.imageType ?? null,
      approvalStatus: resubmitting ? 'pending' : (existing.approvalStatus ?? 'approved'),
      declineReason: resubmitting ? undefined : existing.declineReason,
      updatedAt: new Date().toISOString(),
    };

    if (isCloudConnected && existing.docId) {
      setCloudListings((prev) => prev.map((l) => (l.id === id ? updated : l)));
      void cloudUpdateListing(existing.docId, {
        title: updated.title,
        description: updated.description,
        price: updated.price,
        category: updated.category,
        condition: updated.condition,
        meetupSpot: updated.meetupSpot,
        image: updated.image,
        images: updated.images,
        imageType: updated.imageType,
        approvalStatus: updated.approvalStatus,
      }).catch(() => {});
    } else {
      setLocalDb((prev) => {
        let notifications = prev.notifications;
        if (resubmitting) {
          const admins = prev.users.filter((u) => u.role === 'admin');
          for (const admin of admins) {
            notifications = pushLocalNotification({ ...prev, notifications }, {
              userId: admin.id,
              title: 'Listing resubmitted for approval',
              detail: `${user.name} updated “${updated.title}” and resubmitted it.`,
              tone: 'amber',
              target: 'admin',
              listingId: updated.id,
            });
          }
        }
        return {
          ...prev,
          listings: prev.listings.map((l) => (l.id === id ? updated : l)),
          notifications,
        };
      });
    }
    return { ok: true, listing: updated };
  };

  const approveListing: StoreContextValue['approveListing'] = (id) => {
    if (!user || user.role !== 'admin') {
      return { ok: false, error: 'Only admins can approve listings.' };
    }
    const existing = db.listings.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Listing not found.' };
    const now = new Date().toISOString();

    if (isCloudConnected && existing.docId) {
      setCloudListings((prev) =>
        prev.map((l) =>
          l.id === id
            ? { ...l, approvalStatus: 'approved', declineReason: undefined, reviewedAt: now, reviewedBy: user.name, updatedAt: now }
            : l,
        ),
      );
      void cloudUpdateListing(existing.docId, {
        approvalStatus: 'approved',
        declineReason: '',
        reviewedBy: user.name,
      }).catch(() => {});
      if (existing.sellerUid) {
        sendCloudNotification({
          userUid: existing.sellerUid,
          userId: existing.sellerId,
          title: 'Listing approved',
          detail: `Your post “${existing.title}” is now live on the UniSell marketplace.`,
          tone: 'green',
          target: 'listing',
          listingId: id,
        });
      }
    } else {
      setLocalDb((prev) => ({
        ...prev,
        listings: prev.listings.map((l) =>
          l.id === id
            ? { ...l, approvalStatus: 'approved', declineReason: undefined, reviewedAt: now, reviewedBy: user.name, updatedAt: now }
            : l,
        ),
        notifications: pushLocalNotification(prev, {
          userId: existing.sellerId,
          title: 'Listing approved',
          detail: `Your post “${existing.title}” is now live on the UniSell marketplace.`,
          tone: 'green',
          target: 'listing',
          listingId: id,
        }),
      }));
    }
    return { ok: true };
  };

  const declineListing: StoreContextValue['declineListing'] = (id, reason) => {
    if (!user || user.role !== 'admin') {
      return { ok: false, error: 'Only admins can decline listings.' };
    }
    const existing = db.listings.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Listing not found.' };
    const cleanReason = reason.trim() || 'Does not meet campus marketplace guidelines.';
    const now = new Date().toISOString();

    if (isCloudConnected && existing.docId) {
      setCloudListings((prev) =>
        prev.map((l) =>
          l.id === id
            ? { ...l, approvalStatus: 'declined', declineReason: cleanReason, reviewedAt: now, reviewedBy: user.name, updatedAt: now }
            : l,
        ),
      );
      void cloudUpdateListing(existing.docId, {
        approvalStatus: 'declined',
        declineReason: cleanReason,
        reviewedBy: user.name,
      }).catch(() => {});
      if (existing.sellerUid) {
        sendCloudNotification({
          userUid: existing.sellerUid,
          userId: existing.sellerId,
          title: 'Listing declined',
          detail: `“${existing.title}” was declined: ${cleanReason}`,
          tone: 'amber',
          target: 'dashboard',
          listingId: id,
        });
      }
    } else {
      setLocalDb((prev) => ({
        ...prev,
        listings: prev.listings.map((l) =>
          l.id === id
            ? { ...l, approvalStatus: 'declined', declineReason: cleanReason, reviewedAt: now, reviewedBy: user.name, updatedAt: now }
            : l,
        ),
        notifications: pushLocalNotification(prev, {
          userId: existing.sellerId,
          title: 'Listing declined',
          detail: `“${existing.title}” was declined: ${cleanReason}`,
          tone: 'amber',
          target: 'dashboard',
          listingId: id,
        }),
      }));
    }
    return { ok: true };
  };

  const setListingStatus: StoreContextValue['setListingStatus'] = (id, status) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const existing = db.listings.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Listing not found.' };
    if (existing.sellerId !== user.id) {
      return { ok: false, error: 'You can only change your own listings.' };
    }
    const now = new Date().toISOString();
    if (isCloudConnected && existing.docId) {
      setCloudListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status, soldAt: status === 'sold' ? now : l.soldAt, updatedAt: now } : l)),
      );
      void cloudUpdateListing(existing.docId, { status }).catch(() => {});
      if (status === 'sold') {
        const activeRes = cloudReservations.find(
          (r) => r.listingId === id && (r.status === 'accepted' || r.status === 'pending'),
        );
        if (activeRes && activeRes.docId) {
          void cloudUpdateReservationStatus(activeRes.docId, 'completed').catch(() => {});
          if (activeRes.buyerUid) {
            sendCloudNotification({
              userUid: activeRes.buyerUid,
              userId: activeRes.buyerId,
              title: 'Item marked as sold',
              detail: `${existing.title} was handed over by ${user.name}. You can now leave a review.`,
              tone: 'green',
              target: 'review',
              listingId: id,
              reservationId: activeRes.id,
            });
          }
        }
      }
    } else {
      setLocalDb((prev) => {
        let notifications = prev.notifications;
        let reservations = prev.reservations;
        if (status === 'sold') {
          const activeRes = prev.reservations.find(
            (r) => r.listingId === id && (r.status === 'accepted' || r.status === 'pending'),
          );
          if (activeRes) {
            reservations = prev.reservations.map((r) =>
              r.id === activeRes.id ? { ...r, status: 'completed', updatedAt: now } : r,
            );
            notifications = pushLocalNotification(prev, {
              userId: activeRes.buyerId,
              title: 'Item marked as sold',
              detail: `${existing.title} was handed over by ${user.name}. You can now leave a review.`,
              tone: 'green',
              target: 'review',
              listingId: id,
              reservationId: activeRes.id,
            });
          }
        }
        return {
          ...prev,
          listings: prev.listings.map((l) =>
            l.id === id ? { ...l, status, soldAt: status === 'sold' ? now : l.soldAt, updatedAt: now } : l,
          ),
          reservations,
          notifications,
        };
      });
    }
    return { ok: true };
  };

  const deleteListing: StoreContextValue['deleteListing'] = (id) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const existing = db.listings.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Listing not found.' };
    if (existing.sellerId !== user.id && user.role !== 'admin') {
      return { ok: false, error: 'You can only delete your own listings.' };
    }
    if (isCloudConnected && existing.docId) {
      setCloudListings((prev) => prev.filter((l) => l.id !== id));
      void cloudDeleteListing(existing.docId).catch(() => {});
    } else {
      setLocalDb((prev) => ({
        ...prev,
        listings: prev.listings.filter((l) => l.id !== id),
      }));
    }
    setFavorites((prev) => prev.filter((fid) => fid !== id));
    return { ok: true };
  };

  const deleteAllSold = () => {
    if (!user) return 0;
    const targets = db.listings.filter((l) => l.sellerId === user.id && l.status === 'sold');
    if (targets.length === 0) return 0;
    const removeSet = new Set(targets.map((l) => l.id));
    if (isCloudConnected) {
      setCloudListings((prev) => prev.filter((l) => !removeSet.has(l.id)));
      for (const l of targets) {
        if (l.docId) void cloudDeleteListing(l.docId).catch(() => {});
      }
    } else {
      setLocalDb((prev) => ({
        ...prev,
        listings: prev.listings.filter((l) => !removeSet.has(l.id)),
      }));
    }
    setFavorites((prev) => prev.filter((id) => !removeSet.has(id)));
    return targets.length;
  };

  const createReservation: StoreContextValue['createReservation'] = (input) => {
    if (!user) return { ok: false, error: 'Sign in to reserve this item.' };
    const listing = db.listings.find((l) => l.id === input.listingId);
    if (!listing) return { ok: false, error: 'Listing not found.' };
    if (listing.sellerId === user.id) {
      return { ok: false, error: 'You cannot reserve your own listing.' };
    }
    if (listing.status === 'sold') {
      return { ok: false, error: 'This item is already sold.' };
    }
    if (listing.approvalStatus && listing.approvalStatus !== 'approved') {
      return { ok: false, error: 'This listing is not yet approved for reservations.' };
    }
    const existingActive = db.reservations.find(
      (r) =>
        r.listingId === listing.id &&
        r.buyerId === user.id &&
        (r.status === 'pending' || r.status === 'accepted'),
    );
    if (existingActive) {
      return { ok: false, error: 'You already have an active request for this item.' };
    }
    const now = new Date().toISOString();
    const docId = isCloudConnected ? makeDocId('res') : undefined;
    const reservation: Reservation = {
      id: docId ? stableNumericId(docId) : nextId(localDb.reservations),
      docId,
      listingId: listing.id,
      listingDocId: listing.docId,
      buyerId: user.id,
      buyerUid: user.uid,
      sellerId: listing.sellerId,
      sellerUid: listing.sellerUid,
      buyerName: user.name,
      buyerCourse: user.course,
      buyerYearLevel: user.yearLevel,
      listingTitle: listing.title,
      status: 'pending',
      meetupSpot: input.meetupSpot,
      meetupAt: input.meetupAt,
      note: input.note?.trim() ?? '',
      createdAt: now,
      updatedAt: now,
    };

    if (isCloudConnected) {
      setCloudReservations((prev) => [reservation, ...prev]);
      void cloudCreateReservation(reservation).catch(() => {});
      if (listing.sellerUid) {
        sendCloudNotification({
          userUid: listing.sellerUid,
          userId: listing.sellerId,
          title: `${user.name} sent a reserve request`,
          detail: `Review the requested meetup details for ${listing.title}.`,
          tone: 'teal',
          target: 'dashboard',
          listingId: listing.id,
          reservationId: reservation.id,
        });
      }
    } else {
      setLocalDb((prev) => ({
        ...prev,
        reservations: [reservation, ...prev.reservations],
        notifications: pushLocalNotification(prev, {
          userId: listing.sellerId,
          title: `${user.name} sent a reserve request`,
          detail: `Review the requested meetup details for ${listing.title}.`,
          tone: 'teal',
          target: 'dashboard',
          listingId: listing.id,
          reservationId: reservation.id,
        }),
      }));
    }
    return { ok: true, reservation };
  };

  const updateReservationStatus: StoreContextValue['updateReservationStatus'] = (
    reservationId,
    status,
  ) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const existing = db.reservations.find((r) => r.id === reservationId);
    if (!existing) return { ok: false, error: 'Reservation not found.' };
    if ((status === 'accepted' || status === 'declined') && existing.sellerId !== user.id) {
      return { ok: false, error: 'Only the seller can respond to this request.' };
    }
    if (status === 'cancelled' && existing.buyerId !== user.id) {
      return { ok: false, error: 'Only the buyer can cancel this request.' };
    }
    const now = new Date().toISOString();

    if (isCloudConnected && existing.docId) {
      setCloudReservations((prev) =>
        prev.map((r) => (r.id === reservationId ? { ...r, status, updatedAt: now } : r)),
      );
      void cloudUpdateReservationStatus(existing.docId, status).catch(() => {});
      if (status === 'accepted') {
        const listing = cloudListings.find((l) => l.id === existing.listingId);
        if (listing?.docId) {
          void cloudUpdateListing(listing.docId, { status: 'reserved' }).catch(() => {});
        }
        if (existing.buyerUid) {
          sendCloudNotification({
            userUid: existing.buyerUid,
            userId: existing.buyerId,
            title: 'Your reserve was accepted',
            detail: `${user.name} accepted your ${existing.listingTitle} request.`,
            tone: 'green',
            target: 'listing',
            listingId: existing.listingId,
            reservationId,
          });
        }
      } else if (status === 'declined' && existing.buyerUid) {
        sendCloudNotification({
          userUid: existing.buyerUid,
          userId: existing.buyerId,
          title: 'Reserve request declined',
          detail: `${user.name} declined your ${existing.listingTitle} request.`,
          tone: 'amber',
          target: 'listing',
          listingId: existing.listingId,
          reservationId,
        });
      } else if (status === 'cancelled' && existing.sellerUid) {
        sendCloudNotification({
          userUid: existing.sellerUid,
          userId: existing.sellerId,
          title: 'Reserve request cancelled',
          detail: `${user.name} cancelled their request for ${existing.listingTitle}.`,
          tone: 'amber',
          target: 'dashboard',
          listingId: existing.listingId,
          reservationId,
        });
      }
    } else {
      setLocalDb((prev) => {
        let listings = prev.listings;
        let notifications = prev.notifications;
        if (status === 'accepted') {
          listings = prev.listings.map((l) =>
            l.id === existing.listingId ? { ...l, status: 'reserved', updatedAt: now } : l,
          );
          notifications = pushLocalNotification(prev, {
            userId: existing.buyerId,
            title: 'Your reserve was accepted',
            detail: `${user.name} accepted your ${existing.listingTitle} request.`,
            tone: 'green',
            target: 'listing',
            listingId: existing.listingId,
            reservationId,
          });
        } else if (status === 'declined') {
          notifications = pushLocalNotification(prev, {
            userId: existing.buyerId,
            title: 'Reserve request declined',
            detail: `${user.name} declined your ${existing.listingTitle} request.`,
            tone: 'amber',
            target: 'listing',
            listingId: existing.listingId,
            reservationId,
          });
        } else if (status === 'cancelled') {
          notifications = pushLocalNotification(prev, {
            userId: existing.sellerId,
            title: 'Reserve request cancelled',
            detail: `${user.name} cancelled their request for ${existing.listingTitle}.`,
            tone: 'amber',
            target: 'dashboard',
            listingId: existing.listingId,
            reservationId,
          });
        }
        return {
          ...prev,
          listings,
          reservations: prev.reservations.map((r) =>
            r.id === reservationId ? { ...r, status, updatedAt: now } : r,
          ),
          notifications,
        };
      });
    }
    return { ok: true };
  };

  const markNotificationRead = (id: number) => {
    if (!user) return;
    if (isCloudConnected) {
      const target = cloudNotifications.find((n) => n.id === id);
      if (target?.docId && !target.read) {
        setCloudNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        void cloudMarkNotificationRead(target.docId).catch(() => {});
      }
      return;
    }
    setLocalDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id && n.userId === user.id ? { ...n, read: true } : n,
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    if (!user) return;
    if (isCloudConnected) {
      const unread = cloudNotifications.filter((n) => !n.read && n.docId);
      setCloudNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      for (const n of unread) {
        if (n.docId) void cloudMarkNotificationRead(n.docId).catch(() => {});
      }
      return;
    }
    setLocalDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === user.id ? { ...n, read: true } : n,
      ),
    }));
  };

  const getOrCreateChat: StoreContextValue['getOrCreateChat'] = (listingId) => {
    if (!user) return { ok: false, error: 'Sign in to message the seller.' };
    const listing = db.listings.find((l) => l.id === listingId);
    if (!listing) return { ok: false, error: 'Listing not found.' };
    if (listing.sellerId === user.id) {
      return { ok: false, error: 'You cannot message yourself about your own listing.' };
    }
    const existing = db.chats.find((c) => c.listingId === listingId && c.buyerId === user.id);
    if (existing) return { ok: true, chat: existing };
    const now = new Date().toISOString();
    const docId = isCloudConnected ? makeDocId('cht') : undefined;
    const created: Chat = {
      id: docId ? stableNumericId(docId) : nextId(localDb.chats),
      docId,
      listingId: listing.id,
      listingDocId: listing.docId,
      buyerId: user.id,
      buyerUid: user.uid,
      sellerId: listing.sellerId,
      sellerUid: listing.sellerUid,
      buyerName: user.name,
      sellerName: listing.sellerName,
      listingTitle: listing.title,
      listingPrice: listing.price,
      listingImage: listing.image,
      listingCategory: listing.category,
      listingStatus: listing.status,
      lastMessage: '',
      lastMessageAt: now,
      createdAt: now,
      updatedAt: now,
    };
    if (isCloudConnected && docId) {
      setCloudChats((prev) => [created, ...prev]);
      const p = cloudCreateChat(created)
        .catch(() => {})
        .finally(() => {
          pendingChatCreatesRef.current.delete(docId);
        });
      pendingChatCreatesRef.current.set(docId, p);
    } else {
      setLocalDb((prev) => ({ ...prev, chats: [created, ...prev.chats] }));
    }
    return { ok: true, chat: created };
  };

  const sendMessage: StoreContextValue['sendMessage'] = (chatId, body) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const chat = db.chats.find((c) => c.id === chatId);
    if (!chat) return { ok: false, error: 'Conversation not found.' };
    if (chat.buyerId !== user.id && chat.sellerId !== user.id) {
      return { ok: false, error: 'Not authorized for this conversation.' };
    }
    const trimmed = body.trim();
    if (!trimmed) return { ok: false, error: 'Enter a message.' };
    const now = new Date().toISOString();
    const msgDocId = isCloudConnected ? makeDocId('msg') : undefined;
    const message: ChatMessage = {
      id: msgDocId ? stableNumericId(msgDocId) : nextId(localDb.chatMessages),
      docId: msgDocId,
      chatId,
      chatDocId: chat.docId,
      senderId: user.id,
      senderUid: user.uid,
      body: trimmed,
      createdAt: now,
      read: false,
    };

    if (isCloudConnected && chat.docId) {
      setCloudChatMessages((prev) => ({
        ...prev,
        [chat.docId!]: [...(prev[chat.docId!] ?? []), message],
      }));
      setCloudChats((prev) =>
        prev.map((c) =>
          c.id === chatId ? { ...c, lastMessage: trimmed, lastMessageAt: now, updatedAt: now } : c,
        ),
      );
      const pendingChat = pendingChatCreatesRef.current.get(chat.docId);
      if (pendingChat) {
        void pendingChat.then(() => cloudSendMessage(chat.docId!, message).catch(() => {}));
      } else {
        void cloudSendMessage(chat.docId, message).catch(() => {});
      }
    } else {
      setLocalDb((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, message],
        chats: prev.chats.map((c) =>
          c.id === chatId ? { ...c, lastMessage: trimmed, lastMessageAt: now, updatedAt: now } : c,
        ),
      }));
    }
    return { ok: true, message };
  };

  const markChatRead = (chatId: number) => {
    if (!user) return;
    if (isCloudConnected) {
      const chat = cloudChats.find((c) => c.id === chatId);
      if (!chat?.docId) return;
      const msgs = cloudChatMessages[chat.docId] ?? [];
      for (const m of msgs) {
        if (m.senderId !== user.id && !m.read && m.docId) {
          void cloudMarkMessageRead(chat.docId, m.docId).catch(() => {});
        }
      }
      return;
    }
    setLocalDb((prev) => ({
      ...prev,
      chatMessages: prev.chatMessages.map((m) =>
        m.chatId === chatId && m.senderId !== user.id && !m.read ? { ...m, read: true } : m,
      ),
    }));
  };

  const submitReview: StoreContextValue['submitReview'] = (input) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const reservation = db.reservations.find((r) => r.id === input.reservationId);
    if (!reservation) return { ok: false, error: 'Completed sale not found.' };
    const isBuyer = reservation.buyerId === user.id;
    const isSeller = reservation.sellerId === user.id;
    if (!isBuyer && !isSeller) return { ok: false, error: 'Not part of this sale.' };
    if (db.reviews.some((r) => r.reservationId === reservation.id && r.reviewerId === user.id)) {
      return { ok: false, error: 'You already reviewed this completed sale.' };
    }
    const revieweeId = isBuyer ? reservation.sellerId : reservation.buyerId;
    const revieweeUid = isBuyer ? reservation.sellerUid : reservation.buyerUid;
    const revieweeUser = db.users.find((u) => u.id === revieweeId);
    const docId = isCloudConnected ? makeDocId('rev') : undefined;
    const review: Review = {
      id: docId ? stableNumericId(docId) : nextId(localDb.reviews),
      docId,
      listingId: input.listingId,
      reservationId: reservation.id,
      reviewerId: user.id,
      reviewerUid: user.uid,
      reviewerName: user.name,
      revieweeId,
      revieweeUid,
      revieweeName: revieweeUser?.name ?? (isBuyer ? 'Seller' : reservation.buyerName),
      rating: input.rating,
      tags: input.tags,
      comment: input.comment.trim(),
      createdAt: new Date().toISOString(),
    };

    if (isCloudConnected) {
      setCloudReviews((prev) => [review, ...prev]);
      void cloudCreateReview(review).catch(() => {});
      if (revieweeUid) {
        sendCloudNotification({
          userUid: revieweeUid,
          userId: revieweeId,
          title: 'New review received',
          detail: `${user.name} gave you ${input.rating} stars${review.comment ? `: “${review.comment}”` : '.'}`,
          tone: 'blue',
          target: 'shop',
          listingId: input.listingId,
          reservationId: reservation.id,
        });
      }
    } else {
      setLocalDb((prev) => ({
        ...prev,
        reviews: [review, ...prev.reviews],
        notifications: pushLocalNotification(prev, {
          userId: revieweeId,
          title: 'New review received',
          detail: `${user.name} gave you ${input.rating} stars${review.comment ? `: “${review.comment}”` : '.'}`,
          tone: 'blue',
          target: 'shop',
          listingId: input.listingId,
          reservationId: reservation.id,
        }),
      }));
    }
    return { ok: true, review };
  };

  const createReport: StoreContextValue['createReport'] = (input) => {
    if (!user) return { ok: false, error: 'Sign in to report a listing.' };
    const listing = db.listings.find((l) => l.id === input.listingId);
    if (!listing) return { ok: false, error: 'Listing not found.' };
    if (listing.sellerId === user.id) {
      return { ok: false, error: 'You cannot report your own listing.' };
    }
    const existingReports = db.reports ?? [];
    const alreadyOpen = existingReports.some(
      (r) => r.listingId === listing.id && r.reporterId === user.id && r.status === 'pending',
    );
    if (alreadyOpen) {
      return { ok: false, error: 'You already have an open report for this listing.' };
    }
    const docId = isCloudConnected ? makeDocId('rpt') : undefined;
    const report: ListingReport = {
      id: docId ? stableNumericId(docId) : nextId(existingReports),
      docId,
      listingId: listing.id,
      listingDocId: listing.docId,
      listingTitle: listing.title,
      listingImage: listing.image ?? listing.images?.[0] ?? null,
      sellerId: listing.sellerId,
      sellerUid: listing.sellerUid,
      sellerName: listing.sellerName,
      reporterId: user.id,
      reporterUid: user.uid,
      reporterName: user.name,
      reporterEmail: user.email,
      reason: input.reason,
      details: input.details.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (isCloudConnected) {
      setCloudReports((prev) => [report, ...prev]);
      void cloudCreateReport(report).catch(() => {});
    } else {
      setLocalDb((prev) => {
        let notifications = prev.notifications;
        const admins = prev.users.filter((u) => u.role === 'admin');
        for (const admin of admins) {
          notifications = pushLocalNotification({ ...prev, notifications }, {
            userId: admin.id,
            title: 'New listing report',
            detail: `${user.name} reported “${listing.title}” for ${input.reason}.`,
            tone: 'amber',
            target: 'admin',
            listingId: listing.id,
          });
        }
        return {
          ...prev,
          reports: [report, ...(prev.reports ?? [])],
          notifications,
        };
      });
    }
    return { ok: true, report };
  };

  const resolveReport: StoreContextValue['resolveReport'] = (reportId, status, adminNote) => {
    if (!user || user.role !== 'admin') {
      return { ok: false, error: 'Only admins can update reports.' };
    }
    const existing = (db.reports ?? []).find((r) => r.id === reportId);
    if (!existing) return { ok: false, error: 'Report not found.' };
    const now = new Date().toISOString();
    const cleanNote = adminNote?.trim() || undefined;

    if (isCloudConnected && existing.docId) {
      setCloudReports((prev) =>
        prev.map((r) =>
          r.id === reportId ? { ...r, status, resolvedAt: now, adminNote: cleanNote } : r,
        ),
      );
      void cloudResolveReport(existing.docId, status, cleanNote).catch(() => {});
    } else {
      setLocalDb((prev) => ({
        ...prev,
        reports: (prev.reports ?? []).map((r) =>
          r.id === reportId ? { ...r, status, resolvedAt: now, adminNote: cleanNote } : r,
        ),
      }));
    }
    return { ok: true };
  };

  const resetDemoData = () => {
    const fresh = ensureSeedDefaults(structuredClone(seedData) as SeedDatabase);
    setLocalDb(fresh);
    setFavorites([]);
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(FAVORITES_KEY);
    if (user && !isCloudConnected) {
      const match = fresh.users.find((u) => u.id === user.id);
      persistSession(match ? toSafeUser(match) : null);
    }
  };

  const userNotifications = useMemo(() => {
    if (!user) return [];
    return db.notifications
      .filter((n) => (isCloudConnected && user.uid ? n.userUid === user.uid : n.userId === user.id))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.notifications, user, isCloudConnected]);

  const unreadNotifications = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications],
  );

  const chatThreads: ChatThread[] = useMemo(() => {
    if (!user) return [];
    return db.chats
      .filter((c) => c.buyerId === user.id || c.sellerId === user.id)
      .map((chat) => {
        const msgs = db.chatMessages
          .filter((m) => m.chatId === chat.id)
          .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        const last = msgs[msgs.length - 1];
        const unreadCount = msgs.filter((m) => m.senderId !== user.id && !m.read).length;
        return {
          ...chat,
          lastMessage: last ? last.body : chat.lastMessage || 'No messages yet',
          lastMessageAt: last ? last.createdAt : chat.lastMessageAt || chat.updatedAt,
          unreadCount,
        };
      })
      .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
  }, [db.chats, db.chatMessages, user]);

  const unreadMessages = useMemo(
    () => chatThreads.reduce((sum, t) => sum + t.unreadCount, 0),
    [chatThreads],
  );

  const pendingApprovalCount = useMemo(
    () => db.listings.filter((l) => l.approvalStatus === 'pending').length,
    [db.listings],
  );

  const openReportsCount = useMemo(
    () => (db.reports ?? []).filter((r) => r.status === 'pending').length,
    [db.reports],
  );

  return (
    <StoreContext.Provider
      value={{
        db,
        user,
        favorites,
        unreadNotifications,
        unreadMessages,
        pendingApprovalCount,
        openReportsCount,
        chatThreads,
        userNotifications,
        isCloudConnected,
        isCloudSession,
        isSyncingCloud,
        cloudReady,
        login,
        loginWithGoogle,
        signup,
        logout,
        authReady,
        refreshCloudStudents,
        seedSampleCatalog,
        updateProfile,
        changePassword,
        resetPassword,
        toggleFavorite,
        createListing,
        updateListing,
        setListingStatus,
        approveListing,
        declineListing,
        deleteListing,
        deleteAllSold,
        createReservation,
        updateReservationStatus,
        markNotificationRead,
        markAllNotificationsRead,
        getOrCreateChat,
        sendMessage,
        markChatRead,
        submitReview,
        createReport,
        resolveReport,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
