export const CATEGORIES = [
  'Textbooks',
  'Uniforms',
  'Gadgets',
  'Dorm Items',
  'Food',
  'Others',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CONDITIONS = ['New', 'Used'] as const;
export type Condition = (typeof CONDITIONS)[number];

export const MEETUP_SPOTS = [
  'Admin Building',
  'College of Business',
  'Dormitory Gate',
  'Gymnasium',
  'IT Building Lobby',
  'Main Gate',
  'Main Library Lobby',
  'Nursing Building',
  'PE Building Entrance',
  'Science Building',
  'Student Center',
] as const;
export type MeetupSpot = (typeof MEETUP_SPOTS)[number];

export const COURSES = ['BSIT', 'BSCS', 'BSED', 'BSBA', 'BSN', 'BSA'] as const;
export const YEAR_LEVELS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
] as const;

export const LISTING_STATUSES = ['available', 'reserved', 'sold'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export type ImageSource = 'camera' | 'gallery';

export interface User {
  id: number;
  uid?: string;
  name: string;
  email: string;
  course: string;
  yearLevel: string;
  studentId?: string;
  role?: 'student' | 'admin';
  /**
   * Optional profile photo as a compressed `data:image/jpeg;base64,...` URI.
   * `null`/missing means the initials avatar is shown.
   */
  photo?: string | null;
}

export interface StoredUser extends User {
  password: string;
}

export interface Listing {
  id: number;
  docId?: string;
  title: string;
  description: string;
  price: number;
  category: Category;
  condition: Condition;
  status: ListingStatus;
  approvalStatus?: 'pending' | 'approved' | 'declined';
  declineReason?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  image: string | null;
  images?: string[];
  imageSources?: ImageSource[];
  imageType?: 'sample' | 'camera' | null;
  sellerId: number;
  sellerUid?: string;
  sellerName: string;
  sellerCourse: string;
  sellerYearLevel: string;
  meetupSpot: string;
  createdAt: string;
  soldAt?: string | null;
  updatedAt?: string;
}

export const RESERVATION_STATUSES = [
  'pending',
  'accepted',
  'declined',
  'cancelled',
  'completed',
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export interface Reservation {
  id: number;
  docId?: string;
  listingId: number;
  listingDocId?: string;
  buyerId: number;
  buyerUid?: string;
  sellerId: number;
  sellerUid?: string;
  buyerName: string;
  buyerCourse: string;
  buyerYearLevel: string;
  listingTitle: string;
  status: ReservationStatus;
  meetupSpot: string;
  meetupAt: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export type NotificationTone = 'teal' | 'green' | 'amber' | 'blue';
export type NotificationTarget = 'listing' | 'dashboard' | 'shop' | 'review' | 'admin' | 'none';

export interface AppNotification {
  id: number;
  docId?: string;
  userId: number;
  userUid?: string;
  title: string;
  detail: string;
  tone: NotificationTone;
  target: NotificationTarget;
  listingId?: number | null;
  reservationId?: number | null;
  createdAt: string;
  read: boolean;
  sample?: boolean;
}

export interface Chat {
  id: number;
  docId?: string;
  listingId: number;
  listingDocId?: string;
  buyerId: number;
  buyerUid?: string;
  sellerId: number;
  sellerUid?: string;
  buyerName: string;
  sellerName: string;
  listingTitle: string;
  listingPrice: number;
  listingImage: string | null;
  listingCategory: Category;
  listingStatus: ListingStatus;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string;
  lastMessageAt?: string;
  sample?: boolean;
}

export interface ChatMessage {
  id: number;
  docId?: string;
  chatId: number;
  chatDocId?: string;
  senderId: number;
  senderUid?: string;
  body: string;
  createdAt: string;
  read: boolean;
  sample?: boolean;
}

export interface ChatThread extends Chat {
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export const REVIEW_TAGS = [
  'On time',
  'As described',
  'Friendly',
  'Fair price',
] as const;
export type ReviewTag = (typeof REVIEW_TAGS)[number];

export interface Review {
  id: number;
  docId?: string;
  listingId: number;
  reservationId: number;
  reviewerId: number;
  reviewerUid?: string;
  reviewerName: string;
  revieweeId: number;
  revieweeUid?: string;
  revieweeName: string;
  rating: number;
  tags: ReviewTag[];
  comment: string;
  createdAt: string;
  sample?: boolean;
}

export const REPORT_REASONS = [
  'Misleading or fake item',
  'Inappropriate content',
  'Scam or suspicious seller',
  'Overpriced or duplicate post',
  'Prohibited campus item',
  'Other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportStatus = 'pending' | 'resolved' | 'dismissed';

export interface ListingReport {
  id: number;
  docId?: string;
  listingId: number;
  listingDocId?: string;
  listingTitle: string;
  listingImage: string | null;
  sellerId: number;
  sellerUid?: string;
  sellerName: string;
  reporterId: number;
  reporterUid?: string;
  reporterName: string;
  reporterEmail: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  createdAt: string;
  resolvedAt?: string;
  adminNote?: string;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface SeedDatabase {
  users: StoredUser[];
  categories: { id: number; name: Category; icon: string }[];
  listings: Listing[];
  reservations: Reservation[];
  notifications: AppNotification[];
  reviews: Review[];
  chats: Chat[];
  chatMessages: ChatMessage[];
  reports?: ListingReport[];
}

export type RouteName =
  | 'welcome'
  | 'login'
  | 'signup'
  | 'home'
  | 'search'
  | 'details'
  | 'post'
  | 'favorites'
  | 'messages'
  | 'chat'
  | 'notifications'
  | 'dashboard'
  | 'admin'
  | 'profile'
  | 'edit-profile'
  | 'settings';
