import React, {useEffect, useState} from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {CheckCircle2, Loader2, Lock, Mail, User, X} from 'lucide-react';
import {auth, googleProvider} from '../lib/firebase';
import {formatFirebaseAuthError} from '../lib/firebaseWorkspace';

interface AuthModalProps {
  initialMode: 'login' | 'signup';
  onClose: () => void;
  onPrepareDisplayName?: (displayName: string) => void;
  onFirebaseAuthenticated: (user: FirebaseUser, preferredDisplayName?: string) => Promise<void>;
  onLaunchDemo: () => void;
}

type AuthStep = 'login' | 'signup' | 'recover';

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode,
  onClose,
  onPrepareDisplayName,
  onFirebaseAuthenticated,
  onLaunchDemo,
}) => {
  const [step, setStep] = useState<AuthStep>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting && !googleSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting, googleSubmitting]);

  const validateEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleGoogleAuth = async () => {
    setError('');
    setNotice('');
    setGoogleSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await cred.user.getIdToken().catch(() => undefined);
      const googleName =
        cred.user.displayName ||
        cred.user.providerData?.find((p) => p?.displayName)?.displayName ||
        undefined;
      await onFirebaseAuthenticated(cred.user, googleName);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!validateEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      onPrepareDisplayName?.(cleanName);
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, {displayName: cleanName});
      // Send verification email in background without blocking onboarding
      void sendEmailVerification(cred.user).catch(() => undefined);
      await onFirebaseAuthenticated(cred.user, cleanName);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail) || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      await onFirebaseAuthenticated(cred.user, cred.user.displayName || undefined);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmail(cleanEmail)) {
      setError('Enter the email address associated with your account.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setNotice('Password reset link sent. Check your inbox and return here to sign in.');
      setPassword('');
      setStep('login');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || googleSubmitting;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#151412]/72 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="LIFE COMPASS Account Access"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#F5F1E9] text-[#1F241E] border border-[#1F241E]/12 p-7 relative">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-[#1F241E]/60 hover:text-[#1F241E] hover:bg-[#1F241E]/6 transition-colors cursor-pointer disabled:opacity-40"
          aria-label="Close modal"
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-xs font-semibold text-[#B87B3E]">
          Life Compass · Powered by North Star IT Solution
        </p>
        <h2 className="mt-1.5 font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#1F241E]">
          {step === 'signup' && 'Create Your Workspace'}
          {step === 'login' && 'Welcome Back'}
          {step === 'recover' && 'Reset Password'}
        </h2>
        <p className="mt-1.5 text-xs text-[#1F241E]/65 leading-relaxed">
          {step === 'signup' &&
            'Create your private cloud-synced workspace to keep your goals, daily actions, and reflections aligned across devices.'}
          {step === 'login' &&
            'Sign in to access your private vision, goals, daily plan, and journal.'}
          {step === 'recover' &&
            'We will send a secure password reset email to your registered address.'}
        </p>

        {notice && (
          <div className="mt-4 p-3 rounded-lg bg-[#95AD95]/25 border border-[#95AD95]/50 text-xs text-[#1F241E] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#213026]" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-900/10 border border-red-900/20 text-xs text-red-900 leading-relaxed">
            {error}
          </div>
        )}

        {step !== 'recover' && (
          <div className="mt-5">
            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={busy}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-white border border-[#1F241E]/18 text-[#1F241E] hover:bg-[#FCFBF8] transition-colors flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
            >
              {googleSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#213026]" />
              ) : (
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.08.72-2.46 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.09A12 12 0 0 0 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.25 14.27a7.21 7.21 0 0 1 0-4.54V6.64H1.25a12 12 0 0 0 0 10.72l4-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.64l4 3.09C6.2 6.88 8.86 4.76 12 4.76z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#1F241E]/12" />
              <span className="text-[11px] text-[#1F241E]/45">or continue with email</span>
              <div className="h-px flex-1 bg-[#1F241E]/12" />
            </div>
          </div>
        )}

        {step === 'signup' && (
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1F241E]/40" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Elena Vance"
                  disabled={busy}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1F241E]/40" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={busy}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1F241E]/40" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  disabled={busy}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] hover:bg-[#2B3E31] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Create Account</span>
            </button>
          </form>
        )}

        {step === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1F241E]/40" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  disabled={busy}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                  required
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[#1F241E]/80">Password</label>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setStep('recover');
                  }}
                  className="text-xs text-[#213026] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#1F241E]/40" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  disabled={busy}
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] hover:bg-[#2B3E31] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Sign In</span>
            </button>
          </form>
        )}

        {step === 'recover' && (
          <form onSubmit={handleRecover} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#1F241E]/80 mb-1.5">
                Account Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={busy}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#1F241E]/15 focus:outline-none focus:border-[#213026]"
                required
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] hover:bg-[#2B3E31] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Send Password Reset Email</span>
            </button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-[#1F241E]/12 flex flex-col gap-3 text-center">
          <button
            type="button"
            onClick={onLaunchDemo}
            disabled={busy}
            className="w-full py-2.5 text-xs font-medium rounded-lg border border-[#1F241E]/20 text-[#1F241E] hover:bg-[#1F241E]/5 transition-colors cursor-pointer disabled:opacity-50"
          >
            Explore Interactive Demo Workspace
          </button>

          <p className="text-xs text-[#1F241E]/70">
            {step === 'login' ? (
              <>
                New to LIFE COMPASS?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setStep('signup');
                  }}
                  className="font-semibold text-[#1F241E] underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setStep('login');
                  }}
                  className="font-semibold text-[#1F241E] underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};
