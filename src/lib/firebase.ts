import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AppNotification,
  Category,
  Chat,
  ChatMessage,
  Condition,
  Listing,
  ListingReport,
  ListingStatus,
  NotificationTarget,
  NotificationTone,
  ReportReason,
  ReportStatus,
  Reservation,
  ReservationStatus,
  Review,
  ReviewTag,
  StoredUser,
} from '../types';

const app = initializeApp(firebaseConfig);

function createPersistentFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createPersistentFirestore();
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => {});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const studentGoogleProvider = new GoogleAuthProvider();
studentGoogleProvider.setCustomParameters({
  prompt: 'select_account',
  hd: 'dorsu.edu.ph',
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const VERIFIED_ADMIN_EMAILS = ['merviejoyalbite@gmail.com', 'admin@dorsu.edu.ph'];

/** Deterministic positive integer from a string ID so Web & Android match 1:1. */
export function stableNumericId(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (Math.abs(hash) % 900_000_000) + 1000;
}

export function makeDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

function clamp(str: string, max: number, fallback: string): string {
  const cleaned = str.trim();
  if (!cleaned) return fallback;
  return cleaned.length > max ? cleaned.slice(0, max) : cleaned;
}

function toIsoString(value: unknown, fallback?: string): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string' && value) return value;
  if (value && typeof value === 'object' && 'seconds' in value) {
    const secs = Number((value as { seconds?: unknown }).seconds);
    if (Number.isFinite(secs)) return new Date(secs * 1000).toISOString();
  }
  return fallback ?? new Date().toISOString();
}

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  course: string;
  yearLevel: string;
  photoURL?: string;
  isDorsuVerified: boolean;
}

export interface CloudPrivateInfo {
  uid: string;
  email: string;
  studentId?: string;
  provider: string;
}

function isOfflineError(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return code === 'unavailable' || msg.includes('offline') || msg.includes('network');
}

async function getDocPreferServer(ref: ReturnType<typeof doc>, serverFirst = false) {
  if (!serverFirst) return getDoc(ref);
  try {
    return await getDocFromServer(ref);
  } catch (error) {
    if (isOfflineError(error)) {
      return getDoc(ref);
    }
    throw error;
  }
}

export async function getCloudUserProfile(
  uid: string,
  options?: { serverFirst?: boolean },
): Promise<CloudUserProfile | null> {
  const path = `userProfiles/${uid}`;
  try {
    const snap = await getDocPreferServer(doc(db, 'userProfiles', uid), options?.serverFirst);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      displayName: String(data.displayName ?? 'Student'),
      course: String(data.course ?? 'BSIT'),
      yearLevel: String(data.yearLevel ?? '1st Year'),
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
      isDorsuVerified: Boolean(data.isDorsuVerified),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getCloudPrivateInfo(
  uid: string,
  options?: { serverFirst?: boolean },
): Promise<CloudPrivateInfo | null> {
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDocPreferServer(
      doc(db, 'users', uid, 'private', 'info'),
      options?.serverFirst,
    );
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      email: String(data.email ?? ''),
      studentId: typeof data.studentId === 'string' ? data.studentId : undefined,
      provider: String(data.provider ?? 'google.com'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Syncs a Google-authenticated user's public profile and PII-isolated private record to Firestore.
 * Uses updateDoc for existing profiles (never touching createdAt) and skips no-op writes.
 */
export async function syncGoogleUserProfile(
  fbUser: FirebaseUser,
  meta: { displayName?: string; course: string; yearLevel: string; studentId?: string },
): Promise<void> {
  const uid = fbUser.uid;
  const email = (fbUser.email ?? '').trim().toLowerCase();
  if (!uid || !email) return;

  const isDorsuVerified = email.endsWith('@dorsu.edu.ph');
  const displayName = clamp(
    meta.displayName || fbUser.displayName || email.split('@')[0] || 'Student',
    80,
    'Student',
  );
  const course = clamp(meta.course, 24, 'BSIT');
  const yearLevel = clamp(meta.yearLevel, 24, '1st Year');
  const photoURL = fbUser.photoURL && fbUser.photoURL.length <= 500 ? fbUser.photoURL : undefined;
  const cleanedStudentId = meta.studentId?.trim().toUpperCase().slice(0, 32);

  const publicPath = `userProfiles/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  try {
    const publicRef = doc(db, 'userProfiles', uid);
    const existingPublic = await getDocPreferServer(publicRef, true);

    if (existingPublic.exists()) {
      const cur = existingPublic.data();
      const updates: Record<string, unknown> = {};
      if (cur.displayName !== displayName) updates.displayName = displayName;
      if (cur.course !== course) updates.course = course;
      if (cur.yearLevel !== yearLevel) updates.yearLevel = yearLevel;
      if (Boolean(cur.isDorsuVerified) !== isDorsuVerified) updates.isDorsuVerified = isDorsuVerified;
      if (photoURL && cur.photoURL !== photoURL) updates.photoURL = photoURL;
      if (Object.keys(updates).length > 0) {
        updates.updatedAt = serverTimestamp();
        await updateDoc(publicRef, updates);
      }
    } else {
      const publicPayload: Record<string, unknown> = {
        uid,
        displayName,
        course,
        yearLevel,
        isDorsuVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...(photoURL ? { photoURL } : {}),
      };
      await setDoc(publicRef, publicPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  try {
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    const existingPrivate = await getDocPreferServer(privateRef, true);

    if (existingPrivate.exists()) {
      const cur = existingPrivate.data();
      const updates: Record<string, unknown> = {};
      const nextEmail = email.slice(0, 254);
      if (cur.email !== nextEmail) updates.email = nextEmail;
      if (cur.provider !== 'google.com') updates.provider = 'google.com';
      if (cleanedStudentId && cur.studentId !== cleanedStudentId) {
        updates.studentId = cleanedStudentId;
      }
      if (Object.keys(updates).length > 0) {
        updates.updatedAt = serverTimestamp();
        await updateDoc(privateRef, updates);
      }
    } else {
      const privatePayload: Record<string, unknown> = {
        uid,
        email: email.slice(0, 254),
        provider: 'google.com',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...(cleanedStudentId ? { studentId: cleanedStudentId } : {}),
      };
      await setDoc(privateRef, privatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function listCloudStudents(): Promise<StoredUser[]> {
  const path = 'userProfiles';
  try {
    const snap = await getDocs(query(collection(db, 'userProfiles'), limit(200)));
    const rows = await Promise.all(
      snap.docs.map(async (profileDoc) => {
        const p = profileDoc.data();
        const uid = String(p.uid ?? profileDoc.id);
        let email = '';
        let studentId = '';
        try {
          const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
          if (privSnap.exists()) {
            const priv = privSnap.data();
            email = String(priv.email ?? '');
            studentId = typeof priv.studentId === 'string' ? priv.studentId : '';
          }
        } catch {
          // ignore individual private lookup failures
        }
        const isAdminEmail = VERIFIED_ADMIN_EMAILS.includes(email.toLowerCase());
        return {
          id: stableNumericId(uid),
          uid,
          name: String(p.displayName ?? 'Student'),
          email: email || `${uid.slice(0, 6)}@dorsu.edu.ph`,
          password: '',
          course: String(p.course ?? 'BSIT'),
          yearLevel: String(p.yearLevel ?? '1st Year'),
          studentId: studentId || undefined,
          role: isAdminEmail ? ('admin' as const) : ('student' as const),
          photo: typeof p.photoURL === 'string' ? p.photoURL : null,
        } satisfies StoredUser;
      }),
    );
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Mappers ---
export function mapListingDoc(docId: string, data: Record<string, unknown>): Listing {
  const rawImages = Array.isArray(data.images)
    ? data.images.filter((s): s is string => typeof s === 'string' && s.length > 0)
    : [];
  const image =
    typeof data.image === 'string' && data.image.length > 0 ? data.image : rawImages[0] ?? null;
  const images = rawImages.length > 0 ? rawImages : image ? [image] : [];
  const rawImageType = data.imageType;
  const imageType: 'sample' | 'camera' | null =
    rawImageType === 'sample' || rawImageType === 'camera' ? rawImageType : null;
  return {
    id: typeof data.legacyId === 'number' ? data.legacyId : stableNumericId(docId),
    docId,
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    price: Number(data.price ?? 0),
    category: (data.category as Category) ?? 'Others',
    condition: (data.condition as Condition) ?? 'Used',
    status: (data.status as ListingStatus) ?? 'available',
    approvalStatus:
      data.approvalStatus === 'pending' ||
      data.approvalStatus === 'approved' ||
      data.approvalStatus === 'declined'
        ? data.approvalStatus
        : 'approved',
    declineReason: typeof data.declineReason === 'string' ? data.declineReason : undefined,
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : undefined,
    meetupSpot: String(data.meetupSpot ?? 'Main Gate'),
    image,
    images,
    imageSources: imageType === 'camera' ? ['camera'] : [],
    imageType,
    sellerId: typeof data.sellerId === 'number' ? data.sellerId : stableNumericId(String(data.sellerUid ?? '')),
    sellerUid: typeof data.sellerUid === 'string' ? data.sellerUid : undefined,
    sellerName: String(data.sellerName ?? 'Student'),
    sellerCourse: String(data.sellerCourse ?? 'BSIT'),
    sellerYearLevel: String(data.sellerYearLevel ?? '1st Year'),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapReservationDoc(docId: string, data: Record<string, unknown>): Reservation {
  return {
    id: typeof data.legacyId === 'number' ? data.legacyId : stableNumericId(docId),
    docId,
    listingId: Number(data.listingId ?? 0),
    listingDocId: typeof data.listingDocId === 'string' ? data.listingDocId : undefined,
    listingTitle: String(data.listingTitle ?? ''),
    buyerId: Number(data.buyerId ?? 0),
    buyerUid: typeof data.buyerUid === 'string' ? data.buyerUid : undefined,
    buyerName: String(data.buyerName ?? 'Student'),
    buyerCourse: String(data.buyerCourse ?? 'BSIT'),
    buyerYearLevel: String(data.buyerYearLevel ?? '1st Year'),
    sellerId: Number(data.sellerId ?? 0),
    sellerUid: typeof data.sellerUid === 'string' ? data.sellerUid : undefined,
    status: (data.status as ReservationStatus) ?? 'pending',
    meetupSpot: String(data.meetupSpot ?? 'Main Gate'),
    meetupAt: String(data.meetupAt ?? new Date().toISOString()),
    note: typeof data.note === 'string' ? data.note : '',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapChatDoc(docId: string, data: Record<string, unknown>): Chat {
  return {
    id: typeof data.legacyId === 'number' ? data.legacyId : stableNumericId(docId),
    docId,
    listingId: Number(data.listingId ?? 0),
    listingDocId: typeof data.listingDocId === 'string' ? data.listingDocId : undefined,
    buyerId: Number(data.buyerId ?? 0),
    buyerUid: typeof data.buyerUid === 'string' ? data.buyerUid : undefined,
    buyerName: String(data.buyerName ?? 'Student'),
    sellerId: Number(data.sellerId ?? 0),
    sellerUid: typeof data.sellerUid === 'string' ? data.sellerUid : undefined,
    sellerName: String(data.sellerName ?? 'Seller'),
    listingTitle: String(data.listingTitle ?? ''),
    listingPrice: Number(data.listingPrice ?? 0),
    listingImage: typeof data.listingImage === 'string' && data.listingImage.length > 0 ? data.listingImage : null,
    listingCategory: (data.listingCategory as Category) ?? 'Others',
    listingStatus: (data.listingStatus as ListingStatus) ?? 'available',
    lastMessage: typeof data.lastMessage === 'string' ? data.lastMessage : '',
    lastMessageAt: typeof data.lastMessageAt === 'string' ? data.lastMessageAt : toIsoString(data.updatedAt),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function mapChatMessageDoc(docId: string, data: Record<string, unknown>): ChatMessage {
  return {
    id: typeof data.legacyId === 'number' ? data.legacyId : stableNumericId(docId),
    docId,
    chatId: Number(data.chatId ?? 0),
    chatDocId: typeof data.chatDocId === 'string' ? data.chatDocId : undefined,
    senderId: Number(data.senderId ?? 0),
    senderUid: typeof data.senderUid === 'string' ? data.senderUid : undefined,
    body: String(data.body ?? ''),
    read: Boolean(data.read),
    createdAt: toIsoString(data.createdAt),
  };
}

export function mapNotificationDoc(docId: string, data: Record<string, unknown>): AppNotification {
  return {
    id: typeof data.legacyId === 'number' ? data.legacyId : stableNumericId(docId),
    docId,
    userId: Number(data.userId ?? 0),
    userUid: typeof data.userUid === 'string' ? data.userUid : undefined,
    title: String(data.title ?? ''),
    detail: String(data.detail ?? ''),
    tone: (data.tone as NotificationTone) ?? 'teal',
    target: (data.target as NotificationTarget) ?? 'none',
    listingId: typeof data.listingId === 'number' ? data.listingId : null,
    reservationId: typeof data.reservationId === 'number' ? data.reservationId : null,
    read: Boolean(data.read),
    createdAt: toIsoString(data.createdAt),
  };
}

export function mapReviewDoc(docId: string, data: Record<string, unknown>): Review {
  return {
    id: typeof data.legacyId === 'number' ? data.legacyId : stableNumericId(docId),
    docId,
    listingId: Number(data.listingId ?? 0),
    reservationId: Number(data.reservationId ?? 0),
    reviewerId: Number(data.reviewerId ?? 0),
    reviewerUid: typeof data.reviewerUid === 'string' ? data.reviewerUid : undefined,
    reviewerName: String(data.reviewerName ?? 'Student'),
    revieweeId: Number(data.revieweeId ?? 0),
    revieweeUid: typeof data.revieweeUid === 'string' ? data.revieweeUid : undefined,
    revieweeName: String(data.revieweeName ?? 'Student'),
    rating: Number(data.rating ?? 5),
    tags: Array.isArray(data.tags) ? (data.tags as ReviewTag[]) : [],
    comment: String(data.comment ?? ''),
    createdAt: toIsoString(data.createdAt),
  };
}

export function mapReportDoc(docId: string, data: Record<string, unknown>): ListingReport {
  return {
    id: typeof data.legacyId === 'number' ? data.legacyId : stableNumericId(docId),
    docId,
    listingId: Number(data.listingId ?? 0),
    listingDocId: typeof data.listingDocId === 'string' ? data.listingDocId : undefined,
    listingTitle: String(data.listingTitle ?? ''),
    listingImage: typeof data.listingImage === 'string' && data.listingImage.length > 0 ? data.listingImage : null,
    sellerId: Number(data.sellerId ?? 0),
    sellerUid: typeof data.sellerUid === 'string' ? data.sellerUid : undefined,
    sellerName: String(data.sellerName ?? 'Seller'),
    reporterId: Number(data.reporterId ?? 0),
    reporterUid: typeof data.reporterUid === 'string' ? data.reporterUid : undefined,
    reporterName: String(data.reporterName ?? 'Student'),
    reporterEmail: String(data.reporterEmail ?? ''),
    reason: (data.reason as ReportReason) ?? 'Other',
    details: String(data.details ?? ''),
    status: (data.status as ReportStatus) ?? 'pending',
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    createdAt: toIsoString(data.createdAt),
    resolvedAt: data.resolvedAt ? toIsoString(data.resolvedAt) : undefined,
  };
}

function sanitizeImage(img: string | null | undefined): string | undefined {
  if (!img) return undefined;
  return img.length <= 200_000 ? img : undefined;
}

function sanitizeImageList(imgs: string[] | undefined): string[] | undefined {
  if (!Array.isArray(imgs) || imgs.length === 0) return undefined;
  const cleaned = imgs
    .filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 160_000)
    .slice(0, 5);
  return cleaned.length > 0 ? cleaned : undefined;
}

// --- Cloud Writes ---
export async function cloudSaveFavorites(uid: string, listingIds: number[]): Promise<void> {
  if (!uid) return;
  const path = `users/${uid}/private/favorites`;
  const cleanIds = Array.from(new Set(listingIds.filter((n) => typeof n === 'number' && Number.isFinite(n)))).slice(0, 100);
  try {
    await setDoc(doc(db, 'users', uid, 'private', 'favorites'), {
      uid,
      listingIds: cleanIds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudCreateListing(listing: Listing): Promise<void> {
  if (!listing.docId || !listing.sellerUid) return;
  const path = `listings/${listing.docId}`;
  const images = sanitizeImageList(listing.images);
  const image = images?.[0] ?? sanitizeImage(listing.image);
  const payload: Record<string, unknown> = {
    id: listing.docId,
    legacyId: listing.id,
    title: clamp(listing.title, 120, 'Item'),
    description: clamp(listing.description, 1500, 'No description provided.'),
    price: Math.max(1, Math.min(1_000_000, Math.round(listing.price))),
    category: listing.category,
    condition: listing.condition,
    status: listing.status,
    approvalStatus: listing.approvalStatus ?? 'pending',
    meetupSpot: clamp(listing.meetupSpot, 100, 'Main Gate'),
    sellerUid: listing.sellerUid,
    sellerId: listing.sellerId,
    sellerName: clamp(listing.sellerName, 80, 'Student'),
    sellerCourse: clamp(listing.sellerCourse, 24, 'BSIT'),
    sellerYearLevel: clamp(listing.sellerYearLevel, 24, '1st Year'),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...(image ? { image } : {}),
    ...(images ? { images } : {}),
    ...(listing.imageType === 'sample' || listing.imageType === 'camera'
      ? { imageType: listing.imageType }
      : {}),
  };
  try {
    await setDoc(doc(db, 'listings', listing.docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateListing(
  docId: string,
  updates: Partial<{
    title: string;
    description: string;
    price: number;
    category: Category;
    condition: Condition;
    status: ListingStatus;
    approvalStatus: 'pending' | 'approved' | 'declined';
    declineReason: string;
    reviewedBy: string;
    meetupSpot: string;
    image: string | null;
    images: string[];
    imageType: 'sample' | 'camera' | null;
    sellerName: string;
    sellerCourse: string;
    sellerYearLevel: string;
  }>,
): Promise<void> {
  const path = `listings/${docId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) clean.title = clamp(updates.title, 120, 'Item');
  if (updates.description !== undefined) clean.description = clamp(updates.description, 1500, 'No description');
  if (updates.price !== undefined) clean.price = Math.max(1, Math.min(1_000_000, Math.round(updates.price)));
  if (updates.category !== undefined) clean.category = updates.category;
  if (updates.condition !== undefined) clean.condition = updates.condition;
  if (updates.status !== undefined) clean.status = updates.status;
  if (updates.approvalStatus !== undefined) clean.approvalStatus = updates.approvalStatus;
  if (updates.declineReason !== undefined) clean.declineReason = clamp(updates.declineReason, 500, '');
  if (updates.reviewedBy !== undefined) clean.reviewedBy = clamp(updates.reviewedBy, 80, 'Admin');
  if (updates.meetupSpot !== undefined) clean.meetupSpot = clamp(updates.meetupSpot, 100, 'Main Gate');
  if (updates.sellerName !== undefined) clean.sellerName = clamp(updates.sellerName, 80, 'Student');
  if (updates.sellerCourse !== undefined) clean.sellerCourse = clamp(updates.sellerCourse, 24, 'BSIT');
  if (updates.sellerYearLevel !== undefined) clean.sellerYearLevel = clamp(updates.sellerYearLevel, 24, '1st Year');
  if (updates.images !== undefined) {
    const imgs = sanitizeImageList(updates.images);
    if (imgs) {
      clean.images = imgs;
      clean.image = imgs[0];
    }
  } else if (updates.image !== undefined) {
    const img = sanitizeImage(updates.image);
    if (img) clean.image = img;
  }
  if (updates.imageType === 'sample' || updates.imageType === 'camera') {
    clean.imageType = updates.imageType;
  }
  try {
    await updateDoc(doc(db, 'listings', docId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteListing(docId: string): Promise<void> {
  const path = `listings/${docId}`;
  try {
    await deleteDoc(doc(db, 'listings', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudCreateReservation(r: Reservation): Promise<void> {
  if (!r.docId || !r.listingDocId || !r.buyerUid || !r.sellerUid) return;
  const path = `reservations/${r.docId}`;
  const payload: Record<string, unknown> = {
    id: r.docId,
    legacyId: r.id,
    listingId: r.listingId,
    listingDocId: r.listingDocId,
    listingTitle: clamp(r.listingTitle, 120, 'Item'),
    buyerUid: r.buyerUid,
    buyerId: r.buyerId,
    buyerName: clamp(r.buyerName, 80, 'Student'),
    buyerCourse: clamp(r.buyerCourse, 24, 'BSIT'),
    buyerYearLevel: clamp(r.buyerYearLevel, 24, '1st Year'),
    sellerUid: r.sellerUid,
    sellerId: r.sellerId,
    status: 'pending',
    meetupSpot: clamp(r.meetupSpot, 100, 'Main Gate'),
    meetupAt: r.meetupAt.slice(0, 64),
    note: (r.note ?? '').trim().slice(0, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'reservations', r.docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudUpdateReservationStatus(
  docId: string,
  status: ReservationStatus,
): Promise<void> {
  const path = `reservations/${docId}`;
  try {
    await updateDoc(doc(db, 'reservations', docId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateChat(chat: Chat): Promise<void> {
  if (!chat.docId || !chat.listingDocId || !chat.buyerUid || !chat.sellerUid) return;
  const path = `chats/${chat.docId}`;
  const img = sanitizeImage(chat.listingImage);
  const payload: Record<string, unknown> = {
    id: chat.docId,
    legacyId: chat.id,
    listingId: chat.listingId,
    listingDocId: chat.listingDocId,
    buyerUid: chat.buyerUid,
    buyerId: chat.buyerId,
    buyerName: clamp(chat.buyerName, 80, 'Student'),
    sellerUid: chat.sellerUid,
    sellerId: chat.sellerId,
    sellerName: clamp(chat.sellerName, 80, 'Seller'),
    listingTitle: clamp(chat.listingTitle, 120, 'Item'),
    listingPrice: Math.max(1, Math.round(chat.listingPrice)),
    listingCategory: chat.listingCategory,
    listingStatus: chat.listingStatus,
    lastMessage: '',
    lastMessageAt: chat.updatedAt.slice(0, 64),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...(img ? { listingImage: img } : {}),
  };
  try {
    await setDoc(doc(db, 'chats', chat.docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudSendMessage(
  chatDocId: string,
  msg: ChatMessage,
): Promise<void> {
  if (!msg.docId || !msg.senderUid) return;
  const msgPath = `chats/${chatDocId}/messages/${msg.docId}`;
  try {
    await setDoc(doc(db, 'chats', chatDocId, 'messages', msg.docId), {
      id: msg.docId,
      legacyId: msg.id,
      chatId: msg.chatId,
      chatDocId,
      senderUid: msg.senderUid,
      senderId: msg.senderId,
      body: clamp(msg.body, 1000, 'Message'),
      read: false,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'chats', chatDocId), {
      lastMessage: clamp(msg.body, 1000, 'Message'),
      lastMessageAt: msg.createdAt.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath);
  }
}

export async function cloudMarkMessageRead(chatDocId: string, msgDocId: string): Promise<void> {
  const path = `chats/${chatDocId}/messages/${msgDocId}`;
  try {
    await updateDoc(doc(db, 'chats', chatDocId, 'messages', msgDocId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateNotification(n: AppNotification): Promise<void> {
  if (!n.docId || !n.userUid) return;
  const path = `notifications/${n.docId}`;
  const payload: Record<string, unknown> = {
    id: n.docId,
    legacyId: n.id,
    userUid: n.userUid,
    userId: n.userId,
    title: clamp(n.title, 120, 'Notification'),
    detail: clamp(n.detail, 400, ''),
    tone: n.tone,
    target: n.target,
    read: false,
    createdAt: serverTimestamp(),
    ...(typeof n.listingId === 'number' ? { listingId: n.listingId } : {}),
    ...(typeof n.reservationId === 'number' ? { reservationId: n.reservationId } : {}),
  };
  try {
    await setDoc(doc(db, 'notifications', n.docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudMarkNotificationRead(docId: string): Promise<void> {
  const path = `notifications/${docId}`;
  try {
    await updateDoc(doc(db, 'notifications', docId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudCreateReview(review: Review): Promise<void> {
  if (!review.docId || !review.reviewerUid || !review.revieweeUid) return;
  const path = `reviews/${review.docId}`;
  try {
    await setDoc(doc(db, 'reviews', review.docId), {
      id: review.docId,
      legacyId: review.id,
      listingId: review.listingId,
      reservationId: review.reservationId,
      reviewerUid: review.reviewerUid,
      reviewerId: review.reviewerId,
      reviewerName: clamp(review.reviewerName, 80, 'Student'),
      revieweeUid: review.revieweeUid,
      revieweeId: review.revieweeId,
      revieweeName: clamp(review.revieweeName, 80, 'Student'),
      rating: Math.max(1, Math.min(5, Math.round(review.rating))),
      tags: review.tags.slice(0, 6),
      comment: review.comment.trim().slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudCreateReport(report: ListingReport): Promise<void> {
  if (!report.docId || !report.listingDocId || !report.reporterUid || !report.sellerUid) return;
  const path = `reports/${report.docId}`;
  const img = sanitizeImage(report.listingImage);
  const payload: Record<string, unknown> = {
    id: report.docId,
    legacyId: report.id,
    listingId: report.listingId,
    listingDocId: report.listingDocId,
    listingTitle: clamp(report.listingTitle, 120, 'Item'),
    sellerUid: report.sellerUid,
    sellerId: report.sellerId,
    sellerName: clamp(report.sellerName, 80, 'Seller'),
    reporterUid: report.reporterUid,
    reporterId: report.reporterId,
    reporterName: clamp(report.reporterName, 80, 'Student'),
    reporterEmail: clamp(report.reporterEmail, 254, 'student@dorsu.edu.ph'),
    reason: report.reason,
    details: report.details.trim().slice(0, 500),
    status: 'pending',
    createdAt: serverTimestamp(),
    ...(img ? { listingImage: img } : {}),
  };
  try {
    await setDoc(doc(db, 'reports', report.docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudResolveReport(
  docId: string,
  status: 'resolved' | 'dismissed',
  adminNote?: string,
): Promise<void> {
  const path = `reports/${docId}`;
  const payload: Record<string, unknown> = {
    status,
    resolvedAt: serverTimestamp(),
    ...(adminNote?.trim() ? { adminNote: adminNote.trim().slice(0, 500) } : {}),
  };
  try {
    await updateDoc(doc(db, 'reports', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** One-time explicit Admin action to populate up to 8 sample campus listings into Firestore. */
export async function cloudSeedSampleListings(
  adminUid: string,
  adminNumericId: number,
  samples: Listing[],
): Promise<number> {
  const path = 'listings';
  const slice = samples.slice(0, 8);
  const batch = writeBatch(db);
  for (const item of slice) {
    const docId = `sample_listing_${item.id}`;
    const img = sanitizeImage(item.image);
    batch.set(doc(db, 'listings', docId), {
      id: docId,
      legacyId: item.id,
      title: clamp(item.title, 120, 'Item'),
      description: clamp(item.description, 1500, 'Campus item'),
      price: Math.max(1, Math.round(item.price)),
      category: item.category,
      condition: item.condition,
      status: item.status === 'sold' ? 'available' : item.status,
      approvalStatus: 'approved',
      meetupSpot: clamp(item.meetupSpot, 100, 'Main Gate'),
      sellerUid: adminUid,
      sellerId: adminNumericId,
      sellerName: clamp(item.sellerName, 80, 'UniSell Admin'),
      sellerCourse: clamp(item.sellerCourse, 24, 'OSA'),
      sellerYearLevel: clamp(item.sellerYearLevel, 24, 'Staff'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      ...(img ? { image: img } : {}),
      imageType: 'sample',
    });
  }
  try {
    await batch.commit();
    return slice.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
