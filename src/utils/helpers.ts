export const DORSU_EMAIL_DOMAIN = '@dorsu.edu.ph';

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isDorsuEmail(email: string): boolean {
  return isValidEmail(email) && email.trim().toLowerCase().endsWith(DORSU_EMAIL_DOMAIN);
}

export function isStandaloneApp(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function validateSchoolEmail(email: string): string | null {
  if (!email.trim()) return 'Please enter your school email.';
  if (!isValidEmail(email)) return 'That does not look like a valid email address.';
  if (!isDorsuEmail(email)) return 'Use your official @dorsu.edu.ph email.';
  return null;
}

export interface PasswordCheck {
  id: string;
  label: string;
  met: boolean;
}

export function getPasswordChecks(password: string): PasswordCheck[] {
  return [
    { id: 'length', label: 'At least 8 characters', met: password.length >= 8 },
    { id: 'upper', label: 'One uppercase letter (A–Z)', met: /[A-Z]/.test(password) },
    { id: 'lower', label: 'One lowercase letter (a–z)', met: /[a-z]/.test(password) },
    { id: 'number', label: 'One number (0–9)', met: /[0-9]/.test(password) },
    {
      id: 'special',
      label: 'One special character (!@#$%...)',
      met: /[^A-Za-z0-9\s]/.test(password),
    },
  ];
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Please enter a password.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(password)) return 'Include at least one uppercase letter (A–Z).';
  if (!/[a-z]/.test(password)) return 'Include at least one lowercase letter (a–z).';
  if (!/[0-9]/.test(password)) return 'Include at least one number (0–9).';
  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return 'Include at least one special character (e.g. !@#$%).';
  }
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter your full name.';
  if (trimmed.length < 2) return 'Name must be at least 2 characters.';
  if (trimmed.length > 60) return 'Keep your name under 60 characters.';
  return null;
}

export function validateStudentId(studentId: string): string | null {
  const trimmed = studentId.trim();
  if (!trimmed) return 'Enter your student ID number.';
  if (trimmed.length < 4 || trimmed.length > 20) {
    return 'Student ID must be between 4 and 20 characters.';
  }
  if (!/^[A-Za-z0-9-]+$/.test(trimmed)) {
    return 'Student ID can only contain letters, numbers, and hyphens.';
  }
  return null;
}

export function validateNewPassword(
  password: string,
  currentPassword: string,
): string | null {
  const basic = validatePassword(password);
  if (basic) return basic;
  if (currentPassword && password === currentPassword) {
    return 'New password must be different from your current password.';
  }
  return null;
}

export function validatePrice(value: number): string | null {
  if (!Number.isFinite(value)) return 'Enter a valid price.';
  if (value <= 0) return 'Price must be greater than zero.';
  return null;
}

export function validateTitle(value: string): string | null {
  if (!value.trim()) return 'Title is required.';
  if (value.trim().length < 4) return 'Title must be at least 4 characters.';
  if (value.trim().length > 80) return 'Keep the title under 80 characters.';
  return null;
}

export function validateDescription(value: string): string | null {
  if (!value.trim()) return 'Description is required.';
  if (value.trim().length < 10) return 'Add a little more detail (at least 10 characters).';
  return null;
}

export function formatPeso(amount: number): string {
  const rounded = Math.round(amount);
  const withCommas = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `₱${withCommas}`;
}

export function formatRelativeDate(isoDate: string): string {
  const created = new Date(isoDate).getTime();
  if (Number.isNaN(created)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - created) / 60_000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function formatMeetupDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const day = date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const time = date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${day} · ${time}`;
}

export function formatReviewDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const startOfDay = (v: Date) =>
    new Date(v.getFullYear(), v.getMonth(), v.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatAverageRating(reviews: { rating: number }[]): string {
  if (reviews.length === 0) return 'New';
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return (total / reviews.length).toFixed(1);
}

export function formatReviewCount(count: number): string {
  return `${count} ${count === 1 ? 'review' : 'reviews'}`;
}

export function maskStudentId(studentId: string): string {
  const digits = studentId.replace(/\D/g, '');
  if (digits.length < 6) return '•'.repeat(Math.max(4, studentId.length));
  return `${digits.slice(0, 4)}-••${digits.slice(-2)}`;
}

export function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
  return initials || '?';
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Resize & compress an uploaded image file to a JPEG data URI for local storage. */
export async function compressImageFile(file: File, maxSize = 800, quality = 0.72): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
