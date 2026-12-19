import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  UserPlus,
  LogIn,
  Eye,
  EyeOff,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { COURSES, YEAR_LEVELS } from '../types';
import {
  validateFullName,
  validatePassword,
  validateSchoolEmail,
} from '../utils/helpers';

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
          <h1 style={{ fontSize: 'clamp(32px, 5vw, 56px)', lineHeight: 1.06, fontWeight: 800, letterSpacing: '-0.03em' }}>
            Buy and sell within <span className="welcome-accent-word">campus.</span>
          </h1>
          <p style={{ fontSize: 'clamp(14px, 2vw, 16px)', color: 'var(--text-muted)', maxWidth: 460 }}>
            Give textbooks, uniforms, calculators, and dorm essentials a second life — with
            verified DOrSU students only.
          </p>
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

          <div className="row-between dorsu-id-caption">
            <span className="row" style={{ gap: 5 }}>
              <ShieldCheck size={13} color="var(--success)" /> Safe campus meet-ups
            </span>
            <span>DOrSU Student ID</span>
          </div>
          </div>
        </div>

        <div className="welcome-actions-block stack">
          <div className="welcome-actions stack">
            <button type="button" className="btn btn-primary btn-lg btn-full" onClick={onSignup}>
              <UserPlus size={18} /> Create an account
            </button>
            <button type="button" className="btn btn-ghost btn-full" onClick={onLogin}>
              <LogIn size={17} /> I already have an account
            </button>
            <PWAInstallButton />
          </div>
          <div className="row-wrap welcome-footer-meta">
            <p className="row" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              <ShieldCheck size={15} color="var(--primary)" /> Verified @dorsu.edu.ph students only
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
  onBack,
  onSignup,
  onSuccess,
}: {
  onBack: () => void;
  onSignup: () => void;
  onSuccess: (role?: 'student' | 'admin') => void;
}) {
  const { login, loginWithGoogle } = useStore();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    const res = await loginWithGoogle();
    setGoogleLoading(false);
    if (!res.ok) {
      setError(res.error);
      if (res.needsSignup) {
        showToast('Please sign up first before using Google sign-in.', 'error');
      }
      return;
    }
    showToast(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
    onSuccess(res.user.role);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = validateSchoolEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    const res = login(email, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showToast(`Welcome back, ${res.user.name.split(' ')[0]}!`, 'success');
    onSuccess(res.user.role);
  };

  return (
    <div className="welcome-grid">
      <div className="welcome-backdrop" aria-hidden="true">
        <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
      </div>
      <div className="container-auth rise-in" style={{ width: '100%' }}>
        <div className="card-solid stack-lg" style={{ padding: 28 }}>
          <div className="row-between">
            <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
              <ArrowLeft size={18} />
            </button>
            <BrandMark compact />
          </div>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700 }}>Welcome back</h1>
            <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
              Sign in with your verified @dorsu.edu.ph account.
            </p>
          </div>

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
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="login-pw">
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="input"
                  style={{ paddingRight: 44 }}
                  placeholder="Enter your password"
                  value={password}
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

            <button type="submit" className="btn btn-primary btn-lg btn-full">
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
            Already signed up? Use your official <strong>@dorsu.edu.ph</strong> account.
          </p>

          <p style={{ fontSize: 13, textAlign: 'center', color: 'var(--text-muted)' }}>
            New to UniSell?{' '}
            <button
              type="button"
              onClick={onSignup}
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
  onBack,
  onLogin,
  onSuccess,
}: {
  onBack: () => void;
  onLogin: () => void;
  onSuccess: () => void;
}) {
  const { signup, loginWithGoogle } = useStore();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [course, setCourse] = useState<string>(COURSES[0]);
  const [yearLevel, setYearLevel] = useState<string>(YEAR_LEVELS[0]);
  const [password, setPassword] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignup = async () => {
    setError(null);
    const nameErr = validateFullName(name);
    if (nameErr) {
      setError('Enter your full name, course, and year level first before signing up with Google.');
      document.getElementById('su-name')?.focus();
      return;
    }
    setGoogleLoading(true);
    const res = await loginWithGoogle({
      signupProfile: { name: name.trim(), course, yearLevel },
    });
    setGoogleLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    showToast(`Welcome to UniSell, ${res.user.name.split(' ')[0]}!`, 'success');
    onSuccess();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nameErr = validateFullName(name);
    if (nameErr) return setError(nameErr);
    const emailErr = validateSchoolEmail(email);
    if (emailErr) return setError(emailErr);
    const pwErr = validatePassword(password);
    if (pwErr) return setError(pwErr);

    const res = signup({ name, email, password, course, yearLevel });
    if (!res.ok) return setError(res.error);
    showToast('Account created! Welcome to UniSell.', 'success');
    onSuccess();
  };

  return (
    <div className="welcome-grid">
      <div className="welcome-backdrop" aria-hidden="true">
        <img src="/assets/aistudio/image_1e3b220f.png" alt="" referrerPolicy="no-referrer" />
      </div>
      <div className="container-auth rise-in" style={{ width: '100%' }}>
        <div className="card-solid stack-lg" style={{ padding: 28 }}>
          <div className="row-between">
            <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
              <ArrowLeft size={18} />
            </button>
            <BrandMark compact />
          </div>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700 }}>Join UniSell</h1>
            <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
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
              <input
                id="su-pw"
                type="password"
                autoComplete="new-password"
                className="input"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
              />
            </div>

            {error && <p className="field-error">{error}</p>}

            <button type="submit" className="btn btn-primary btn-lg btn-full">
              <UserPlus size={18} /> Create account
            </button>
          </form>

          <div className="row" style={{ gap: 10 }}>
            <div className="divider" style={{ flex: 1 }} />
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>or</span>
            <div className="divider" style={{ flex: 1 }} />
          </div>

          <GoogleSignInButton
            label="Sign up with Google"
            loading={googleLoading}
            onClick={handleGoogleSignup}
          />

          <p style={{ fontSize: 11.5, textAlign: 'center', color: 'var(--text-muted)' }}>
            Fill in your full name, course, and year level above to sign up with your official{' '}
            <strong>@dorsu.edu.ph</strong> Google account.
          </p>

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
