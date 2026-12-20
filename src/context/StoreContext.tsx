import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import seedData from '../data/seed.json';
import {
  auth,
  googleProvider,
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

const PENDING_SEED_FLAG = 'unisell.admin.pendingSeeded.v1';

const SEEDED_PENDING_LISTINGS: Listing[] = [
  {
    id: 101,
    title: 'Casio fx-991CW Scientific Calculator (Almost New)',
    description:
      'Used only for one midterm week. Includes protective cover and original box. Meeting at IT Building Lobby.',
    price: 950,
    category: 'Gadgets',
    condition: 'Used',
    status: 'available',
    approvalStatus: 'pending',
    image: '/images/08-casio-fx-991ex-scientific-calculator.jpg',
    images: ['/images/08-casio-fx-991ex-scientific-calculator.jpg'],
    imageType: 'sample',
    sellerId: 4,
    sellerName: 'Carlo Mendoza',
    sellerCourse: 'BSCS',
    sellerYearLevel: '2nd Year',
    meetupSpot: 'IT Building Lobby',
    createdAt: new Date(Date.now() - 18 * 60_000).toISOString(),
    updatedAt: new Date(Date.now() - 18 * 60_000).toISOString(),
  },
  {
    id: 102,
    title: 'DOrSU Nursing Scrubs (Large, Navy Blue)',
    description:
      'Clean navy blue nursing scrub set, size large. No tears or fading. Ready for campus pickup.',
    price: 420,
    category: 'Uniforms',
    condition: 'Used',
    status: 'available',
    approvalStatus: 'pending',
    image: '/images/02-dorsu-pe-uniform-medium.jpg',
    images: ['/images/02-dorsu-pe-uniform-medium.jpg'],
    imageType: 'sample',
    sellerId: 1,
    sellerName: 'Mika Santos',
    sellerCourse: 'BSIT',
    sellerYearLevel: '3rd Year',
    meetupSpot: 'Nursing Building',
    createdAt: new Date(Date.now() - 45 * 60_000).toISOString(),
    updatedAt: new Date(Date.now() - 45 * 60_000).toISOString(),
  },
];

function ensureSeedDefaults(db: SeedDatabase, forcePendingSeed = false): SeedDatabase {
  const hasAdmin = db.users.some((u) => u.email.toLowerCase() === ADMIN_ACCOUNT.email);
  const users = hasAdmin
    ? db.users.map((u) =>
        u.email.toLowerCase() === ADMIN_ACCOUNT.email
          ? { ...u, role: 'admin' as const }
          : { ...u, role: u.role ?? ('student' as const) },
      )
    : [...db.users.map((u) => ({ ...u, role: u.role ?? ('student' as const) })), ADMIN_ACCOUNT];

  let listings: Listing[] = db.listings.map((l) => ({
    ...l,
    approvalStatus: l.approvalStatus ?? ('approved' as const),
  }));

  let shouldSeedPending = forcePendingSeed;
  if (!shouldSeedPending) {
    try {
      shouldSeedPending = localStorage.getItem(PENDING_SEED_FLAG) !== '1';
    } catch {
      shouldSeedPending = false;
    }
  }

  if (shouldSeedPending) {
    const existingIds = new Set(listings.map((l) => l.id));
    const additions = SEEDED_PENDING_LISTINGS.filter((item) => !existingIds.has(item.id));
    if (additions.length > 0) {
      listings = [...additions, ...listings];
    }
    try {
      localStorage.setItem(PENDING_SEED_FLAG, '1');
    } catch {
      // ignore
    }
  }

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

  login: (
    email: string,
    password: string,
    options?: { studentOnly?: boolean },
  ) => { ok: true; user: User } | { ok: false; error: string };
  loginWithGoogle: (options?: {
    adminOnly?: boolean;
    signupProfile?: { name: string; studentId: string; course: string; yearLevel: string };
  }) => Promise<{ ok: true; user: User } | { ok: false; error: string; needsSignup?: boolean }>;
  signup: (input: {
    name: string;
    email: string;
    password: string;
    course: string;
    yearLevel: string;
    studentId?: string;
  }) => { ok: true; user: User } | { ok: false; error: string };
  logout: () => void;
  authReady: boolean;
  updateProfile: (input: { name: string; course: string; yearLevel: string; photo?: string | null }) => { ok: true } | { ok: false; error: string };
  changePassword: (currentPassword: string, newPassword: string) => { ok: true } | { ok: false; error: string };
  resetPassword: (
    email: string,
    studentId: string,
    newPassword: string,
  ) => { ok: true } | { ok: false; error: string };

  toggleFavorite: (listingId: number) => void;
  createListing: (payload: NewListingPayload) => { ok: true; listing: Listing } | { ok: false; error: string };
  updateListing: (id: number, payload: NewListingPayload) => { ok: true; listing: Listing } | { ok: false; error: string };
  setListingStatus: (id: number, status: ListingStatus) => { ok: true } | { ok: false; error: string };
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

  getOrCreateChat: (listingId: number) => { ok: true; chat: Chat } | { ok: false; error: string };
  sendMessage: (chatId: number, body: string) => { ok: true; message: ChatMessage } | { ok: false; error: string };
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
  const [db, setDb] = useState<SeedDatabase>(() => loadDb());
  const [user, setUser] = useState<User | null>(() => loadSessionUser(loadDb()));
  const [favorites, setFavorites] = useState<number[]>(() => loadFavorites());
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, () => {
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      // ignore quota errors
    }
  }, [db]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  const persistSession = (u: User | null) => {
    setUser(u);
    try {
      if (u) localStorage.setItem(SESSION_KEY, JSON.stringify(u));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const pushNotification = useCallback(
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

  const login: StoreContextValue['login'] = (email, password, options) => {
    const normalized = email.trim().toLowerCase();
    if (!isDorsuEmail(normalized)) {
      return { ok: false, error: 'Use your official @dorsu.edu.ph email.' };
    }
    const found = db.users.find((u) => u.email.toLowerCase() === normalized);
    if (!found || found.password !== password) {
      return { ok: false, error: 'Incorrect email or password.' };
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
    if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    if (db.users.some((u) => (u.studentId ?? '').trim().toUpperCase() === cleanedId)) {
      return { ok: false, error: 'This student ID number is already registered.' };
    }
    const newUser: StoredUser = {
      id: nextId(db.users),
      name: input.name.trim(),
      email: normalized,
      password: input.password,
      course: input.course,
      yearLevel: input.yearLevel,
      studentId: cleanedId,
      role: 'student',
      photo: null,
    };
    setDb((prev) => ({ ...prev, users: [...prev.users, newUser] }));
    const safe = toSafeUser(newUser);
    return { ok: true, user: safe };
  };

  const loginWithGoogle: StoreContextValue['loginWithGoogle'] = async (options) => {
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

      const existing = db.users.find((u) => u.email.toLowerCase() === normalized);

      if (!options?.adminOnly && !existing && !options?.signupProfile) {
        await signOut(auth).catch(() => {});
        return {
          ok: false,
          needsSignup: true,
          error:
            'No student account found for this email. Please sign up with your information first before signing in with Google.',
        };
      }

      const signupProfile = options?.signupProfile;
      const cleanedSignupId = signupProfile?.studentId.trim().toUpperCase();

      if (signupProfile && cleanedSignupId) {
        const duplicateIdOwner = db.users.find(
          (u) =>
            (u.studentId ?? '').trim().toUpperCase() === cleanedSignupId &&
            u.email.toLowerCase() !== normalized,
        );
        if (duplicateIdOwner) {
          await signOut(auth).catch(() => {});
          return {
            ok: false,
            error: 'This student ID number is already registered.',
          };
        }
      }

      const role: 'student' | 'admin' =
        options?.adminOnly && (existing?.role === 'admin' || isAdminEmail) ? 'admin' : 'student';
      const displayName =
        signupProfile?.name.trim() ||
        fbUser.displayName?.trim() ||
        existing?.name ||
        normalized.split('@')[0];
      const course = signupProfile?.course || existing?.course || (role === 'admin' ? 'ADMIN' : 'BSIT');
      const yearLevel =
        signupProfile?.yearLevel || existing?.yearLevel || (role === 'admin' ? 'Staff' : '1st Year');
      const photo = fbUser.photoURL ?? existing?.photo ?? null;

      let targetUser: StoredUser;
      if (existing) {
        targetUser = {
          ...existing,
          name: signupProfile?.name.trim() || existing.name || displayName,
          course: signupProfile?.course || existing.course,
          yearLevel: signupProfile?.yearLevel || existing.yearLevel,
          studentId: cleanedSignupId || existing.studentId,
          role,
          photo,
        };
        setDb((prev) => ({
          ...prev,
          users: prev.users.map((u) => (u.id === existing.id ? targetUser : u)),
        }));
      } else {
        targetUser = {
          id: nextId(db.users),
          name: displayName,
          email: normalized,
          password: '',
          course,
          yearLevel,
          studentId:
            role === 'admin'
              ? 'ADMIN-001'
              : cleanedSignupId || `2026-${String(Math.floor(1000 + Math.random() * 8999))}`,
          role,
          photo,
        };
        setDb((prev) => ({
          ...prev,
          users: [...prev.users, targetUser],
        }));
      }

      const safe = toSafeUser(targetUser);

      // Sync split public/private profile records to Firestore (errors logged as structured JSON)
      try {
        await syncGoogleUserProfile(fbUser, { course, yearLevel });
      } catch {
        // Structured error already logged by handleFirestoreError
      }

      if (signupProfile) {
        // Account created from Sign Up page: redirect to Log In screen instead of opening dashboard
        await signOut(auth).catch(() => {});
        return { ok: true, user: safe };
      }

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
    }
  };

  const logout = () => {
    persistSession(null);
    void signOut(auth).catch(() => {});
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
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === user.id ? { ...u, ...updatedUser } : u,
      ),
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
    persistSession(updatedUser);
    return { ok: true };
  };

  const changePassword: StoreContextValue['changePassword'] = (currentPassword, newPassword) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const found = db.users.find((u) => u.id === user.id);
    if (!found || found.password !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === user.id ? { ...u, password: newPassword } : u,
      ),
    }));
    return { ok: true };
  };

  const resetPassword: StoreContextValue['resetPassword'] = (email, studentId, newPassword) => {
    const normalized = email.trim().toLowerCase();
    const cleanedId = studentId.trim().toUpperCase();
    if (!isDorsuEmail(normalized)) {
      return { ok: false, error: 'Use your official @dorsu.edu.ph email.' };
    }
    const found = db.users.find(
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
    if (pwErr) {
      return { ok: false, error: pwErr };
    }
    setDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === found.id ? { ...u, password: newPassword } : u,
      ),
    }));
    return { ok: true };
  };

  const toggleFavorite = (listingId: number) => {
    setFavorites((prev) =>
      prev.includes(listingId) ? prev.filter((id) => id !== listingId) : [...prev, listingId],
    );
  };

  const createListing: StoreContextValue['createListing'] = (payload) => {
    if (!user) return { ok: false, error: 'Sign in to post a listing.' };
    const now = new Date().toISOString();
    const isAdmin = user.role === 'admin';
    const created: Listing = {
      id: nextId(db.listings),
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
      sellerName: user.name,
      sellerCourse: user.course,
      sellerYearLevel: user.yearLevel,
      meetupSpot: payload.meetupSpot,
      createdAt: now,
      updatedAt: now,
    };
    setDb((prev) => {
      let notifications = prev.notifications;
      if (!isAdmin) {
        const admins = prev.users.filter((u) => u.role === 'admin');
        for (const admin of admins) {
          notifications = pushNotification({ ...prev, notifications }, {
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
    setDb((prev) => {
      let notifications = prev.notifications;
      if (resubmitting) {
        const admins = prev.users.filter((u) => u.role === 'admin');
        for (const admin of admins) {
          notifications = pushNotification({ ...prev, notifications }, {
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
    return { ok: true, listing: updated };
  };

  const approveListing: StoreContextValue['approveListing'] = (id) => {
    if (!user || user.role !== 'admin') {
      return { ok: false, error: 'Only admins can approve listings.' };
    }
    const existing = db.listings.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Listing not found.' };
    const now = new Date().toISOString();
    setDb((prev) => ({
      ...prev,
      listings: prev.listings.map((l) =>
        l.id === id
          ? {
              ...l,
              approvalStatus: 'approved',
              declineReason: undefined,
              reviewedAt: now,
              reviewedBy: user.name,
              updatedAt: now,
            }
          : l,
      ),
      notifications: pushNotification(prev, {
        userId: existing.sellerId,
        title: 'Listing approved',
        detail: `Your post “${existing.title}” is now live on the UniSell marketplace.`,
        tone: 'green',
        target: 'listing',
        listingId: id,
      }),
    }));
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
    setDb((prev) => ({
      ...prev,
      listings: prev.listings.map((l) =>
        l.id === id
          ? {
              ...l,
              approvalStatus: 'declined',
              declineReason: cleanReason,
              reviewedAt: now,
              reviewedBy: user.name,
              updatedAt: now,
            }
          : l,
      ),
      notifications: pushNotification(prev, {
        userId: existing.sellerId,
        title: 'Listing declined',
        detail: `“${existing.title}” was declined: ${cleanReason}`,
        tone: 'amber',
        target: 'dashboard',
        listingId: id,
      }),
    }));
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
    setDb((prev) => {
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
          notifications = pushNotification(prev, {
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
          l.id === id
            ? { ...l, status, soldAt: status === 'sold' ? now : l.soldAt, updatedAt: now }
            : l,
        ),
        reservations,
        notifications,
      };
    });
    return { ok: true };
  };

  const deleteListing: StoreContextValue['deleteListing'] = (id) => {
    if (!user) return { ok: false, error: 'Sign in required.' };
    const existing = db.listings.find((l) => l.id === id);
    if (!existing) return { ok: false, error: 'Listing not found.' };
    if (existing.sellerId !== user.id && user.role !== 'admin') {
      return { ok: false, error: 'You can only delete your own listings.' };
    }
    setDb((prev) => ({
      ...prev,
      listings: prev.listings.filter((l) => l.id !== id),
    }));
    setFavorites((prev) => prev.filter((fid) => fid !== id));
    return { ok: true };
  };

  const deleteAllSold = () => {
    if (!user) return 0;
    const toRemove = db.listings
      .filter((l) => l.sellerId === user.id && l.status === 'sold')
      .map((l) => l.id);
    if (toRemove.length === 0) return 0;
    const removeSet = new Set(toRemove);
    setDb((prev) => ({
      ...prev,
      listings: prev.listings.filter((l) => !removeSet.has(l.id)),
    }));
    setFavorites((prev) => prev.filter((id) => !removeSet.has(id)));
    return toRemove.length;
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
    const reservation: Reservation = {
      id: nextId(db.reservations),
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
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
    setDb((prev) => ({
      ...prev,
      reservations: [reservation, ...prev.reservations],
      notifications: pushNotification(prev, {
        userId: listing.sellerId,
        title: `${user.name} sent a reserve request`,
        detail: `Review the requested meetup details for ${listing.title}.`,
        tone: 'teal',
        target: 'dashboard',
        listingId: listing.id,
        reservationId: reservation.id,
      }),
    }));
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
    setDb((prev) => {
      let listings = prev.listings;
      let notifications = prev.notifications;
      if (status === 'accepted') {
        listings = prev.listings.map((l) =>
          l.id === existing.listingId ? { ...l, status: 'reserved', updatedAt: now } : l,
        );
        notifications = pushNotification(prev, {
          userId: existing.buyerId,
          title: 'Your reserve was accepted',
          detail: `${user.name} accepted your ${existing.listingTitle} request.`,
          tone: 'green',
          target: 'listing',
          listingId: existing.listingId,
          reservationId,
        });
      } else if (status === 'declined') {
        notifications = pushNotification(prev, {
          userId: existing.buyerId,
          title: 'Reserve request declined',
          detail: `${user.name} declined your ${existing.listingTitle} request.`,
          tone: 'amber',
          target: 'listing',
          listingId: existing.listingId,
          reservationId,
        });
      } else if (status === 'cancelled') {
        notifications = pushNotification(prev, {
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
    return { ok: true };
  };

  const markNotificationRead = (id: number) => {
    if (!user) return;
    setDb((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id && n.userId === user.id ? { ...n, read: true } : n,
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    if (!user) return;
    setDb((prev) => ({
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
    const existing = db.chats.find(
      (c) => c.listingId === listingId && c.buyerId === user.id,
    );
    if (existing) return { ok: true, chat: existing };
    const now = new Date().toISOString();
    const created: Chat = {
      id: nextId(db.chats),
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
      buyerName: user.name,
      sellerName: listing.sellerName,
      listingTitle: listing.title,
      listingPrice: listing.price,
      listingImage: listing.image,
      listingCategory: listing.category,
      listingStatus: listing.status,
      createdAt: now,
      updatedAt: now,
    };
    setDb((prev) => ({ ...prev, chats: [created, ...prev.chats] }));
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
    const message: ChatMessage = {
      id: nextId(db.chatMessages),
      chatId,
      senderId: user.id,
      body: trimmed,
      createdAt: now,
      read: false,
    };
    setDb((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, message],
      chats: prev.chats.map((c) => (c.id === chatId ? { ...c, updatedAt: now } : c)),
    }));
    return { ok: true, message };
  };

  const markChatRead = (chatId: number) => {
    if (!user) return;
    setDb((prev) => ({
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
    if (
      db.reviews.some(
        (r) => r.reservationId === reservation.id && r.reviewerId === user.id,
      )
    ) {
      return { ok: false, error: 'You already reviewed this completed sale.' };
    }
    const revieweeId = isBuyer ? reservation.sellerId : reservation.buyerId;
    const revieweeUser = db.users.find((u) => u.id === revieweeId);
    const review: Review = {
      id: nextId(db.reviews),
      listingId: input.listingId,
      reservationId: reservation.id,
      reviewerId: user.id,
      reviewerName: user.name,
      revieweeId,
      revieweeName: revieweeUser?.name ?? (isBuyer ? 'Seller' : reservation.buyerName),
      rating: input.rating,
      tags: input.tags,
      comment: input.comment.trim(),
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      reviews: [review, ...prev.reviews],
      notifications: pushNotification(prev, {
        userId: revieweeId,
        title: 'New review received',
        detail: `${user.name} gave you ${input.rating} stars${input.comment.trim() ? `: “${input.comment.trim()}”` : '.'}`,
        tone: 'blue',
        target: 'shop',
        listingId: input.listingId,
        reservationId: reservation.id,
      }),
    }));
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
      (r) =>
        r.listingId === listing.id &&
        r.reporterId === user.id &&
        r.status === 'pending',
    );
    if (alreadyOpen) {
      return { ok: false, error: 'You already have an open report for this listing.' };
    }
    const cleanDetails = input.details.trim();
    const report: ListingReport = {
      id: nextId(existingReports),
      listingId: listing.id,
      listingTitle: listing.title,
      listingImage: listing.image ?? listing.images?.[0] ?? null,
      sellerId: listing.sellerId,
      sellerName: listing.sellerName,
      reporterId: user.id,
      reporterName: user.name,
      reporterEmail: user.email,
      reason: input.reason,
      details: cleanDetails,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setDb((prev) => {
      let notifications = prev.notifications;
      const admins = prev.users.filter((u) => u.role === 'admin');
      for (const admin of admins) {
        notifications = pushNotification({ ...prev, notifications }, {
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
    setDb((prev) => ({
      ...prev,
      reports: (prev.reports ?? []).map((r) =>
        r.id === reportId
          ? {
              ...r,
              status,
              resolvedAt: now,
              adminNote: cleanNote,
            }
          : r,
      ),
    }));
    return { ok: true };
  };

  const resetDemoData = () => {
    const fresh = ensureSeedDefaults(structuredClone(seedData) as SeedDatabase, true);
    setDb(fresh);
    setFavorites([]);
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(FAVORITES_KEY);
    if (user) {
      const match = fresh.users.find((u) => u.id === user.id);
      persistSession(match ? toSafeUser(match) : null);
    }
  };

  const userNotifications = useMemo(() => {
    if (!user) return [];
    return db.notifications
      .filter((n) => n.userId === user.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.notifications, user]);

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
          lastMessage: last ? last.body : 'No messages yet',
          lastMessageAt: last ? last.createdAt : chat.updatedAt,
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
        login,
        loginWithGoogle,
        signup,
        logout,
        authReady,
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
