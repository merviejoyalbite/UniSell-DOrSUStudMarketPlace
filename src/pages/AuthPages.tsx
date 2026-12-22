import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  UserPlus,
  LogIn,
  Eye,
  EyeOff,
  KeyRound,
  Check,
  CheckCircle2,
  AlertCircle,
  Circle,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { COURSES, YEAR_LEVELS } from '../types';
import {
  getPasswordChecks,
  validateFullName,
  validatePassword,
  validateSchoolEmail,
  validateStudentId,
} from '../utils/helpers';

function PasswordStrengthChecklist({ password }: { password: string }) {
  const checks = getPasswordChecks(password);
  const score = checks.filter((c) => c.met).length;
  const percent = (score / checks.length) * 100;

  let label = 'Enter a password';
  let color = 'var(--border-strong)';
  if (password.length > 0) {
    if (score <= 2) {
      label = 'Weak';
      color = 'var(--danger)';
    } else if (score === 3) {
      label = 'Fair';
      color = 'var(--warning)';
    } else if (score === 4) {
      label = 'Good';
      color = 'var(--accent-strong)';
    } else {
      label = 'Strong';
      color = 'var(--success)';
    }
  }

  return (
    <div className="pw-strength-box" aria-live="polite">
      <div className="pw-strength-header">
        <span>Password strength</span>
        <span style={{ color: password.length > 0 ? color : 'var(--text-muted)' }}>{label}</span>
      </div>
      <div className="pw-strength-track">
        <div
          className="pw-strength-fill"
          style={{ width: `${percent}%`, backgroundColor: color }}
        />
      </div>
      <ul className="pw-checklist">
        {checks.map((rule) => (
          <li key={rule.id} className={`pw-rule ${rule.met ? 'met' : ''}`}>
            {rule.met ? <Check size={13} /> : <Circle size={10} />}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WelcomePage({
  onLogin,
  onSignup,
  onOpenAdminPortal,
}: {
  onLogin: () => void;
  onSignup: () => void;
  onOpenAdminPortal: () => void;
}) {
  return (
    <div className="welcome-grid">
      <div className="welcome-backdrop" aria-hidden="true">
        <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
      </div>
      <div className="welcome-inner rise-in">
        <div className="welcome-header stack">
          <BrandMark />
          <h1 className="welcome-title">
            Buy and sell within <span className="welcome-accent-word">campus.</span>
          </h1>
        </div>

        <div className="dorsu-id-wrapper">
          <div className="dorsu-id-stage">
          <div className="dorsu-lanyard-rig">
            <div className="dorsu-lace-svg-wrap" aria-hidden="true">
              <svg
                className="dorsu-lace-svg"
                viewBox="0 0 200 150"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <linearGradient id="dorsuLaceGrad" x1="0" y1="0" x2="200" y2="150" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#165F5A" />
                    <stop offset="50%" stopColor="#1F7A72" />
                    <stop offset="100%" stopColor="#165F5A" />
                  </linearGradient>
                </defs>
                {/* Top anchor grommet */}
                <circle cx="100" cy="4" r="3" fill="#CBD5E1" />
                {/* Long woven lanyard straps */}
                <path
                  d="M100 118 L48 12 C45 5 55 1 62 9 L100 108"
                  stroke="url(#dorsuLaceGrad)"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M100 118 L152 12 C155 5 145 1 138 9 L100 108"
                  stroke="url(#dorsuLaceGrad)"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Subtle woven orange trim */}
                <path
                  d="M100 114 L52 12"
                  stroke="#F4A261"
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                  opacity="0.78"
                />
                <path
                  d="M100 114 L148 12"
                  stroke="#F4A261"
                  strokeWidth="1.4"
                  strokeDasharray="4 4"
                  opacity="0.78"
                />
                {/* Orange clasp collar */}
                <rect
                  x="85"
                  y="108"
                  width="30"
                  height="16"
                  rx="4.5"
                  fill="#F4A261"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <rect x="91" y="114" width="18" height="4.5" rx="2.25" fill="#D97A2B" />
                {/* Silver swivel ring hooking straight into card slot */}
                <rect
                  x="94.5"
                  y="122"
                  width="11"
                  height="22"
                  rx="5.5"
                  fill="none"
                  stroke="#CBD5E1"
                  strokeWidth="3.2"
                />
              </svg>
            </div>

            <div className="dorsu-id-card" aria-label="DOrSU Student ID Card">
              <div className="dorsu-id-slot" aria-hidden="true" />
              <div className="dorsu-id-header">
                <div className="dorsu-seal-circle" style={{ width: 24, height: 24 }}>
                  <img
                    src="/assets/aistudio/image_ed0a1241.png"
                    alt="Davao Oriental State University official seal"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="dorsu-id-uni">
                  <span className="dorsu-id-uni-name">Davao Oriental State University</span>
                  <span className="dorsu-id-uni-loc">Mati City · Official Student ID</span>
                </div>
              </div>

              <div className="dorsu-id-shimmer" aria-hidden="true" />
              <div className="dorsu-id-body dorsu-id-body-visual">
                <div className="dorsu-id-student-stage" aria-label="Animated student illustration">
                  <svg
                    className="dorsu-student-svg"
                    viewBox="0 0 180 156"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    role="img"
                    aria-label="Animated DOrSU student"
                  >
                    <defs>
                      <linearGradient id="studentBgGrad" x1="0" y1="0" x2="180" y2="156" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#E6F5F3" />
                        <stop offset="100%" stopColor="#D7EAF7" />
                      </linearGradient>
                      <linearGradient id="uniformGrad" x1="90" y1="98" x2="90" y2="156" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#1F7A72" />
                        <stop offset="100%" stopColor="#145650" />
                      </linearGradient>
                    </defs>

                    {/* Soft portrait backdrop */}
                    <rect x="6" y="4" width="168" height="148" rx="18" fill="url(#studentBgGrad)" />
                    <circle cx="90" cy="72" r="52" fill="#FFFFFF" opacity="0.58" />

                    {/* Animated student figure */}
                    <g className="student-bob">
                      {/* Waving hand */}
                      <g className="student-wave">
                        <path
                          d="M126 112 L143 89"
                          stroke="#F2C09B"
                          strokeWidth="10"
                          strokeLinecap="round"
                        />
                        <circle cx="145" cy="86" r="7.5" fill="#F2C09B" />
                      </g>

                      {/* Torso / Uniform */}
                      <path
                        d="M42 152 C42 120 62 106 90 106 C118 106 138 120 138 152 Z"
                        fill="url(#uniformGrad)"
                      />
                      {/* White inner shirt collar */}
                      <path d="M74 108 L90 132 L106 108 Z" fill="#FFFFFF" />
                      <path d="M84 108 L90 120 L96 108" stroke="#F4A261" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                      {/* Mini lanyard on uniform */}
                      <path d="M80 110 L90 138 L100 110" stroke="#F4A261" strokeWidth="2.4" fill="none" />
                      <rect x="86" y="136" width="8" height="10" rx="2" fill="#FFFFFF" />

                      {/* Neck */}
                      <rect x="80" y="90" width="20" height="20" rx="8" fill="#E8B18B" />

                      {/* Hair back */}
                      <path
                        d="M58 64 C58 40 72 28 90 28 C108 28 122 40 122 64 C122 76 118 88 112 94 C104 98 76 98 68 94 C62 88 58 76 58 64 Z"
                        fill="#233443"
                      />

                      {/* Ears */}
                      <circle cx="62" cy="68" r="5.5" fill="#F2C09B" />
                      <circle cx="118" cy="68" r="5.5" fill="#F2C09B" />

                      {/* Head / Face */}
                      <rect x="64" y="42" width="52" height="54" rx="25" fill="#F6C8A6" />

                      {/* Stylish front hair swoop */}
                      <path
                        d="M64 60 C66 43 78 36 96 37 C108 38 116 47 116 60 C110 50 96 47 82 51 C74 53 68 56 64 60 Z"
                        fill="#233443"
                      />

                      {/* Soft blush */}
                      <ellipse cx="73" cy="76" rx="5" ry="2.8" fill="#F4A261" opacity="0.45" />
                      <ellipse cx="107" cy="76" rx="5" ry="2.8" fill="#F4A261" opacity="0.45" />

                      {/* Blinking eyes */}
                      <g className="student-blink">
                        <ellipse cx="79" cy="67" rx="3.2" ry="4" fill="#1F3A4D" />
                        <ellipse cx="101" cy="67" rx="3.2" ry="4" fill="#1F3A4D" />
                        <circle cx="80.2" cy="65.6" r="1.2" fill="#FFFFFF" />
                        <circle cx="102.2" cy="65.6" r="1.2" fill="#FFFFFF" />
                      </g>

                      {/* Warm smile */}
                      <path
                        d="M82 78 C85 83 95 83 98 78"
                        stroke="#B85C4F"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        fill="none"
                      />

                      {/* Graduation cap / academic flair */}
                      <path d="M52 38 L90 22 L128 38 L90 50 Z" fill="#1F3A4D" />
                      <path d="M90 36 L122 44 L122 57" stroke="#F4A261" strokeWidth="2.6" strokeLinecap="round" />
                      <circle cx="122" cy="59" r="3" fill="#F4A261" />
                    </g>
                  </svg>
                </div>
              </div>

              <div className="dorsu-id-footer">
                <div className="dorsu-id-barcode" aria-hidden="true" style={{ width: '100%', justifyContent: 'center' }}>
                  <span style={{ width: 2 }} />
                  <span style={{ width: 4 }} />
                  <span style={{ width: 1 }} />
                  <span style={{ width: 3 }} />
                  <span style={{ width: 2 }} />
                  <span style={{ width: 5 }} />
                  <span style={{ width: 1 }} />
                  <span style={{ width: 3 }} />
                  <span style={{ width: 2 }} />
                  <span style={{ width: 4 }} />
                  <span style={{ width: 2 }} />
                  <span style={{ width: 3 }} />
                  <span style={{ width: 1 }} />
                  <span style={{ width: 4 }} />
                  <span style={{ width: 2 }} />
                  <span style={{ width: 2 }} />
                  <span style={{ width: 5 }} />
                  <span style={{ width: 1 }} />
                  <span style={{ width: 3 }} />
                  <span style={{ width: 2 }} />
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>

        <div className="welcome-actions-block stack">
          <div className="welcome-actions stack">
            <div className="cta-peso-wrap">
              <div className="cta-peso-stage" aria-hidden="true">
                {/* Tiny golden peso sparkle rising in the center */}
                <span className="cta-peso-sparkle cta-peso-sparkle-1">₱</span>
                <span className="cta-peso-sparkle cta-peso-sparkle-2">₱</span>

                {/* Student 1 — walking in from the left carrying a golden ₱ coin */}
                <div className="peso-walker peso-walker-left">
                  <div className="peso-walker-bob">
                    <svg width="36" height="40" viewBox="0 0 36 40" fill="none">
                      <ellipse cx="16" cy="37" rx="9" ry="2.2" fill="rgba(16, 48, 56, 0.22)" />
                      {/* Legs */}
                      <rect className="peso-leg-a" x="12" y="28" width="3.6" height="8" rx="1.8" fill="#1F3A4D" />
                      <rect className="peso-leg-b" x="17" y="28" width="3.6" height="8" rx="1.8" fill="#162A38" />
                      {/* Teal top */}
                      <rect x="10.5" y="18" width="11.5" height="11" rx="4" fill="#1F7A72" />
                      <rect x="14.6" y="18.5" width="3.2" height="5" rx="1" fill="#F4A261" />
                      {/* Head + hair */}
                      <circle cx="16.2" cy="13.5" r="5.5" fill="#F6C8A6" />
                      <path d="M10.8 13 C11 8.5 14 7 17.5 7.4 C20 7.7 21.5 9.8 21.6 13 C19.8 10.6 14 10.2 10.8 13 Z" fill="#233443" />
                      <circle cx="18.2" cy="13.6" r="0.9" fill="#1F3A4D" />
                      {/* Arm raising golden ₱ coin */}
                      <path d="M20.5 21 L25.5 14" stroke="#F6C8A6" strokeWidth="3.2" strokeLinecap="round" />
                      <g className="peso-sign-bounce">
                        <circle cx="27" cy="9.5" r="7.5" fill="#F5B041" stroke="#FFF4D6" strokeWidth="1.6" />
                        <text
                          x="27"
                          y="13"
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="800"
                          fill="#6B3A00"
                          fontFamily="system-ui, sans-serif"
                        >
                          ₱
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>

                {/* Student 2 — smaller helper trailing from left with ₱ coin + tote */}
                <div className="peso-walker peso-walker-trail">
                  <div className="peso-walker-bob peso-bob-delay">
                    <svg width="32" height="36" viewBox="0 0 32 36" fill="none">
                      <ellipse cx="14" cy="33.5" rx="7.5" ry="2" fill="rgba(16, 48, 56, 0.2)" />
                      {/* Legs */}
                      <rect className="peso-leg-b" x="10.5" y="25.5" width="3.2" height="7" rx="1.6" fill="#2A4658" />
                      <rect className="peso-leg-a" x="14.8" y="25.5" width="3.2" height="7" rx="1.6" fill="#1B2E3C" />
                      {/* Warm orange hoodie */}
                      <rect x="9" y="16.5" width="10.5" height="10" rx="3.8" fill="#E88D48" />
                      {/* Little teal tote bag */}
                      <rect x="5" y="20" width="5.2" height="6" rx="1.2" fill="#165F5A" />
                      <path d="M6.2 20 C6.2 18 9 18 9 20" stroke="#165F5A" strokeWidth="1.1" fill="none" />
                      {/* Head + cap */}
                      <circle cx="14.3" cy="12" r="4.8" fill="#F2C09B" />
                      <path d="M9.6 11.2 C10 7.5 13 6.6 16.2 7 C18.2 7.3 19.2 9.2 19.2 11 Z" fill="#165F5A" />
                      <rect x="14" y="10" width="6.5" height="2" rx="1" fill="#165F5A" />
                      {/* Raised mini ₱ sign */}
                      <path d="M18 19 L22.5 13" stroke="#F2C09B" strokeWidth="2.8" strokeLinecap="round" />
                      <g className="peso-sign-bounce">
                        <circle cx="24" cy="9" r="6" fill="#F9C74F" stroke="#FFFFFF" strokeWidth="1.4" />
                        <text
                          x="24"
                          y="12"
                          textAnchor="middle"
                          fontSize="8.8"
                          fontWeight="800"
                          fill="#6B3A00"
                          fontFamily="system-ui, sans-serif"
                        >
                          ₱
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>

                {/* Student 3 — walking in from the right carrying a ₱ placard sign */}
                <div className="peso-walker peso-walker-right">
                  <div className="peso-walker-bob peso-bob-alt">
                    <svg width="38" height="40" viewBox="0 0 38 40" fill="none">
                      <ellipse cx="22" cy="37" rx="9" ry="2.2" fill="rgba(16, 48, 56, 0.22)" />
                      {/* Legs */}
                      <rect className="peso-leg-a" x="17.5" y="28" width="3.6" height="8" rx="1.8" fill="#162A38" />
                      <rect className="peso-leg-b" x="22.5" y="28" width="3.6" height="8" rx="1.8" fill="#1F3A4D" />
                      {/* Cream shirt & teal skirt/waist */}
                      <rect x="16" y="18" width="11.5" height="10.5" rx="4" fill="#FFFFFF" stroke="#1F7A72" strokeWidth="1.1" />
                      <path d="M16 24.5 L27.5 24.5 L28.5 29.5 L15 29.5 Z" fill="#1F7A72" />
                      {/* Head + hair + little grad cap */}
                      <circle cx="21.8" cy="13.5" r="5.3" fill="#F6C8A6" />
                      <path d="M16.5 13 C16.6 8.5 19.5 7 22.8 7.3 C25.8 7.6 27.5 10.2 27.2 14.2 C25.5 11.2 19.5 10.4 16.5 13 Z" fill="#233443" />
                      <path d="M14.5 9.2 L21.8 6.2 L29 9.2 L21.8 11.6 Z" fill="#1F3A4D" />
                      <circle cx="19.6" cy="13.8" r="0.9" fill="#1F3A4D" />
                      {/* Arm holding ₱ sign pole */}
                      <path d="M17.5 21 L12 17" stroke="#F6C8A6" strokeWidth="3.2" strokeLinecap="round" />
                      <g className="peso-sign-bounce">
                        <rect x="10.2" y="10" width="2.2" height="18" rx="1" fill="#8C5A2B" />
                        <rect x="2.5" y="2.5" width="17.5" height="14.5" rx="4.5" fill="#F5B041" stroke="#FFF4D6" strokeWidth="1.5" />
                        <text
                          x="11.2"
                          y="13.6"
                          textAnchor="middle"
                          fontSize="11.2"
                          fontWeight="800"
                          fill="#6B3A00"
                          fontFamily="system-ui, sans-serif"
                        >
                          ₱
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>

                {/* Student 4 — smaller helper trailing from the right with ₱ coin + book */}
                <div className="peso-walker peso-walker-right-trail">
                  <div className="peso-walker-bob peso-bob-delay">
                    <svg width="32" height="36" viewBox="0 0 32 36" fill="none">
                      <ellipse cx="18" cy="33.5" rx="7.5" ry="2" fill="rgba(16, 48, 56, 0.2)" />
                      {/* Legs */}
                      <rect className="peso-leg-b" x="14" y="25.5" width="3.2" height="7" rx="1.6" fill="#1B2E3C" />
                      <rect className="peso-leg-a" x="18.3" y="25.5" width="3.2" height="7" rx="1.6" fill="#2A4658" />
                      {/* Blue campus jacket */}
                      <rect x="12.5" y="16.5" width="10.5" height="10" rx="3.8" fill="#2A6F97" />
                      {/* Little textbook on back side */}
                      <rect x="22" y="19.5" width="5.2" height="6.8" rx="1.2" fill="#D97A2B" stroke="#FFF4D6" strokeWidth="0.9" />
                      {/* Head + hair */}
                      <circle cx="17.7" cy="12" r="4.8" fill="#F2C09B" />
                      <path d="M12.9 11.4 C13.2 7.5 16 6.4 19.2 6.8 C21.5 7.1 22.6 9.1 22.5 11.4 C20.8 9.2 15.6 9 12.9 11.4 Z" fill="#233443" />
                      <circle cx="15.8" cy="12.2" r="0.85" fill="#1F3A4D" />
                      {/* Raised mini ₱ coin */}
                      <path d="M13.8 19 L9.5 13" stroke="#F2C09B" strokeWidth="2.8" strokeLinecap="round" />
                      <g className="peso-sign-bounce">
                        <circle cx="8" cy="9" r="6" fill="#F9C74F" stroke="#FFFFFF" strokeWidth="1.4" />
                        <text
                          x="8"
                          y="12"
                          textAnchor="middle"
                          fontSize="8.8"
                          fontWeight="800"
                          fill="#6B3A00"
                          fontFamily="system-ui, sans-serif"
                        >
                          ₱
                        </text>
                      </g>
                    </svg>
                  </div>
                </div>
              </div>

              <button type="button" className="btn btn-primary btn-lg btn-full cta-peso-btn" onClick={onSignup}>
                <UserPlus size={18} /> Create an account
              </button>
            </div>
            <button type="button" className="btn btn-secondary btn-lg btn-full" onClick={onLogin}>
              <LogIn size={18} /> I already have an account
            </button>
            <PWAInstallButton />
          </div>
          <div className="row-wrap welcome-footer-meta">
            <p className="row welcome-footer-note">
              <ShieldCheck size={16} color="var(--primary)" /> Verified @dorsu.edu.ph students only
            </p>
            <button
              type="button"
              className="desktop-only-link"
              onClick={onOpenAdminPortal}
            >
              Admin Portal (Web) →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage({
  initialEmail = '',
  notice = null,
  onBack,
  onSignup,
  onSuccess,
}: {
  initialEmail?: string;
  notice?: 'created' | 'exists' | null;
  onBack: () => void;
  onSignup: (prefillEmail?: string) => void;
  onSuccess: (role?: 'student' | 'admin') => void;
}) {
  const { login, loginWithGoogle, resetPassword } = useStore();
  const { showToast } = useToast();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignupEmail, setNeedsSignupEmail] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetStudentId, setResetStudentId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = validateSchoolEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    const idErr = validateStudentId(resetStudentId);
    if (idErr) {
      setError(idErr);
      return;
    }
    const pwErr = validatePassword(newPassword);
    if (pwErr) {
      setError(pwErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const res = resetPassword(email, resetStudentId, newPassword);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showToast('Password updated! You can now log in.', 'success');
    setForgotMode(false);
    setPassword('');
    setResetStudentId('');
    setNewPassword('');
    setConfirmPassword('');
    setError(null);
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setNeedsSignupEmail(null);
    setGoogleLoading(true);
    const res = await loginWithGoogle();
    setGoogleLoading(false);
    if (!res.ok) {
      if (res.needsSignup) {
        setNeedsSignupEmail(res.email ?? '');
        showToast('Create your account first, then log in with Google.', 'info');
        return;
      }
      setError(res.error);
      return;
    }
    showToast(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
    onSuccess(res.user.role);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (googleLoading) return;
    setNeedsSignupEmail(null);
    const emailErr = validateSchoolEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    const res = login(email, password, { studentOnly: true });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showToast(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
    onSuccess(res.user.role);
  };

  if (forgotMode) {
    return (
      <div className="welcome-grid welcome-grid-auth">
        <div className="welcome-backdrop" aria-hidden="true">
          <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
        </div>
        <div className="container-auth rise-in">
          <div className="card-solid stack-lg auth-card">
            <div className="row-between">
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setForgotMode(false);
                  setError(null);
                }}
                aria-label="Back to log in"
              >
                <ArrowLeft size={18} />
              </button>
              <BrandMark compact />
            </div>
            <div>
              <h1 className="auth-title">Reset password</h1>
              <p className="auth-subtitle">
                Enter your @dorsu.edu.ph email and Student ID number to set a new password.
              </p>
            </div>

            <form onSubmit={handleResetSubmit} className="stack">
              <div className="field">
                <label className="field-label" htmlFor="reset-email">
                  School email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  className="input"
                  placeholder="name@dorsu.edu.ph"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="reset-student-id">
                  Student ID number
                </label>
                <input
                  id="reset-student-id"
                  autoComplete="off"
                  className="input"
                  placeholder="e.g. 2022-0417"
                  value={resetStudentId}
                  onChange={(e) => {
                    setResetStudentId(e.target.value);
                    setError(null);
                  }}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="reset-new-pw">
                  New password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="reset-new-pw"
                    type={showNewPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="input"
                    style={{ paddingRight: 44 }}
                    placeholder="At least 8 characters"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setError(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      padding: 4,
                    }}
                  >
                    {showNewPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <PasswordStrengthChecklist password={newPassword} />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="reset-confirm-pw">
                  Confirm new password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="reset-confirm-pw"
                    type={showConfirmPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="input"
                    style={{ paddingRight: 44 }}
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      padding: 4,
                    }}
                  >
                    {showConfirmPw ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {confirmPassword.length > 0 &&
                  (confirmPassword === newPassword ? (
                    <span className="pw-match-ok">Passwords match</span>
                  ) : (
                    <span className="field-error">Passwords do not match.</span>
                  ))}
              </div>

              {error && <p className="field-error">{error}</p>}

              <button type="submit" className="btn btn-primary btn-lg btn-full">
                <KeyRound size={18} /> Reset password
              </button>
            </form>

            <p style={{ fontSize: 13, textAlign: 'center', color: 'var(--text-muted)' }}>
              Remembered your password?{' '}
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError(null);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontWeight: 600,
                  padding: 0,
                }}
              >
                Back to log in
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="welcome-grid welcome-grid-auth">
      <div className="welcome-backdrop" aria-hidden="true">
        <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
      </div>
      <div className="container-auth rise-in">
        <div className="card-solid stack-lg auth-card">
          <div className="row-between">
            <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
              <ArrowLeft size={18} />
            </button>
            <BrandMark compact />
          </div>
          <div>
            <h1 className="auth-title">Welcome back</h1>
            <p className="auth-subtitle">
              Sign in with your verified @dorsu.edu.ph account.
            </p>
          </div>

          {notice === 'created' && initialEmail && !needsSignupEmail && (
            <div className="auth-notice auth-notice-success" role="status">
              <div className="auth-notice-row">
                <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Account created for <strong>{initialEmail}</strong>. Tap{' '}
                  <strong>Log in with Google</strong> below to activate permanent sync across Web
                  and Android.
                </span>
              </div>
            </div>
          )}

          {notice === 'exists' && initialEmail && !needsSignupEmail && (
            <div className="auth-notice auth-notice-info" role="status">
              <div className="auth-notice-row">
                <ShieldCheck size={16} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  <strong>{initialEmail}</strong> is already registered. Tap{' '}
                  <strong>Log in with Google</strong> below to sign in right away.
                </span>
              </div>
            </div>
          )}

          {needsSignupEmail !== null && (
            <div className="auth-notice auth-notice-warning" role="alert">
              <div className="auth-notice-row">
                <AlertCircle size={16} color="var(--warning)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  No UniSell account found for{' '}
                  <strong>{needsSignupEmail || 'this Google account'}</strong> yet. Create your
                  account first, then log in with Google.
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onSignup(needsSignupEmail || email.trim())}
                style={{ alignSelf: 'flex-start' }}
              >
                <UserPlus size={15} /> Create account
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="stack">
            <div className="field">
              <label className="field-label" htmlFor="login-email">
                School email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className="input"
                placeholder="name@dorsu.edu.ph"
                value={email}
                disabled={googleLoading}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                  setNeedsSignupEmail(null);
                }}
              />
            </div>

            <div className="field">
              <div className="row-between">
                <label className="field-label" htmlFor="login-pw">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setError(null);
                    setNeedsSignupEmail(null);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary)',
                    fontSize: 13,
                    fontWeight: 600,
                    padding: 0,
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="input"
                  style={{ paddingRight: 44 }}
                  placeholder="Enter your password"
                  value={password}
                  disabled={googleLoading}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    padding: 4,
                  }}
                >
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && <p className="field-error">{error}</p>}

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-full"
              disabled={googleLoading}
            >
              <LogIn size={18} /> Log in
            </button>
          </form>

          <div className="row" style={{ gap: 10 }}>
            <div className="divider" style={{ flex: 1 }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>or</span>
            <div className="divider" style={{ flex: 1 }} />
          </div>

          <GoogleSignInButton
            label="Log in with Google"
            loading={googleLoading}
            onClick={handleGoogleLogin}
          />

          <p style={{ fontSize: 11.5, textAlign: 'center', color: 'var(--text-muted)' }}>
            First time here? Create an account first, then log in with Google using your{' '}
            <strong>@dorsu.edu.ph</strong> email to save &amp; sync across Web and Android.
          </p>

          <p style={{ fontSize: 13, textAlign: 'center', color: 'var(--text-muted)' }}>
            New to UniSell?{' '}
            <button
              type="button"
              onClick={() => onSignup(email.trim())}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary)',
                fontWeight: 600,
                padding: 0,
              }}
            >
              Create an account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export function SignUpPage({
  initialEmail = '',
  onBack,
  onLogin,
  onAlreadyRegistered,
  onSuccess,
}: {
  initialEmail?: string;
  onBack: () => void;
  onLogin: () => void;
  onAlreadyRegistered?: (email: string) => void;
  onSuccess: (registeredEmail: string) => void;
}) {
  const { signup } = useStore();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState(initialEmail);
  const [course, setCourse] = useState<string>(COURSES[0]);
  const [yearLevel, setYearLevel] = useState<string>(YEAR_LEVELS[0]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingEmail, setExistingEmail] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setExistingEmail(null);
    const nameErr = validateFullName(name);
    if (nameErr) return setError(nameErr);
    const idErr = validateStudentId(studentId);
    if (idErr) return setError(idErr);
    const emailErr = validateSchoolEmail(email);
    if (emailErr) return setError(emailErr);
    const pwErr = validatePassword(password);
    if (pwErr) return setError(pwErr);
    if (!confirmPassword) return setError('Please confirm your password.');
    if (password !== confirmPassword) return setError('Passwords do not match.');

    const res = signup({ name, email, password, course, yearLevel, studentId });
    if (!res.ok) {
      if (res.alreadyRegistered && res.email) {
        if (onAlreadyRegistered) {
          showToast('Already registered — sign in with Google to continue.', 'info');
          onAlreadyRegistered(res.email);
          return;
        }
        setExistingEmail(res.email);
      }
      return setError(res.error);
    }
    showToast('Account created! Log in with Google using this email to save & sync your account.', 'success');
    onSuccess(res.user.email);
  };

  return (
    <div className="welcome-grid welcome-grid-auth">
      <div className="welcome-backdrop" aria-hidden="true">
        <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
      </div>
      <div className="container-auth rise-in">
        <div className="card-solid stack-lg auth-card">
          <div className="row-between">
            <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
              <ArrowLeft size={18} />
            </button>
            <BrandMark compact />
          </div>
          <div>
            <h1 className="auth-title">Join UniSell</h1>
            <p className="auth-subtitle">
              Register with your official @dorsu.edu.ph school email.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="stack">
            <div className="field">
              <label className="field-label" htmlFor="su-name">
                Full name
              </label>
              <input
                id="su-name"
                autoComplete="name"
                className="input"
                placeholder="Juan Dela Cruz"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="su-student-id">
                Student ID number
              </label>
              <input
                id="su-student-id"
                autoComplete="off"
                className="input"
                placeholder="e.g. 2022-0417"
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value);
                  setError(null);
                }}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="su-email">
                School email
              </label>
              <input
                id="su-email"
                type="email"
                autoComplete="email"
                className="input"
                placeholder="name@dorsu.edu.ph"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
              />
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="su-course">
                  Course
                </label>
                <select
                  id="su-course"
                  className="select"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                >
                  {COURSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="su-year">
                  Year level
                </label>
                <select
                  id="su-year"
                  className="select"
                  value={yearLevel}
                  onChange={(e) => setYearLevel(e.target.value)}
                >
                  {YEAR_LEVELS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="su-pw">
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="su-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="input"
                  style={{ paddingRight: 44 }}
                  placeholder="Create a strong password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    padding: 4,
                  }}
                >
                  {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <PasswordStrengthChecklist password={password} />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="su-confirm-pw">
                Confirm password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="su-confirm-pw"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="input"
                  style={{ paddingRight: 44 }}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    padding: 4,
                  }}
                >
                  {showConfirmPw ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {confirmPassword.length > 0 &&
                (confirmPassword === password ? (
                  <span className="pw-match-ok">Passwords match</span>
                ) : (
                  <span className="field-error">Passwords do not match.</span>
                ))}
            </div>

            {existingEmail && (
              <div className="auth-notice auth-notice-info" role="status">
                <span>
                  <strong>{existingEmail}</strong> is already registered. You can sign in directly
                  with Google.
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onLogin}
                  style={{ alignSelf: 'flex-start' }}
                >
                  <LogIn size={15} /> Go to Log in
                </button>
              </div>
            )}

            {error && !existingEmail && <p className="field-error">{error}</p>}

            <button type="submit" className="btn btn-primary btn-lg btn-full">
              <UserPlus size={18} /> Create account
            </button>
          </form>

          <p style={{ fontSize: 13, textAlign: 'center', color: 'var(--text-muted)' }}>
            Already have an account?{' '}
            <button
              type="button"
              onClick={onLogin}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary)',
                fontWeight: 600,
                padding: 0,
              }}
            >
              Log in
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
