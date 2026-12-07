import React, { useState } from 'react';
import { ArrowRight, KeyRound, Loader2, Lock, Mail, User } from 'lucide-react';
import { api } from '../lib/api';
import { signInWithGooglePopup } from '../lib/firebaseClient';
import type { UserProfile } from '../types/briefready';
import { useToast } from './ToastProvider';

export type AuthScreenMode = 'login' | 'signup' | 'forgot';

interface AuthViewsProps {
  googleSignInAvailable: boolean;
  onAuthenticated: (user: UserProfile) => void;
}

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill="#F5F1FF" />
      <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7.25" stroke="#A78BFA" strokeWidth="1.5" />
      <path
        d="M10 10.5H18.5C20.433 10.5 22 12.067 22 14C22 15.105 21.488 16.09 20.688 16.731C21.787 17.342 22.5 18.514 22.5 19.85C22.5 21.866 20.866 23.5 18.85 23.5H10V10.5Z"
        stroke="#242333"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M10 16.75H18.25" stroke="#A78BFA" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AuthViews({ googleSignInAvailable, onAuthenticated }: AuthViewsProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<AuthScreenMode>('login');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('Product Lead');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Forgot / Reset flow
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetCode, setResetCode] = useState('');
  const [issuedPreviewCode, setIssuedPreviewCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await api.login({ email, password });
      notify(`Welcome back, ${user.name}.`, 'success');
      onAuthenticated(user);
    } catch (err: any) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const user = await api.signup({ name, email, password, company, role });
      notify('Account created successfully.', 'success');
      onAuthenticated(user);
    } catch (err: any) {
      setError(err.message || 'Could not create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const idToken = await signInWithGooglePopup();
      const user = await api.googleLogin(idToken);
      notify(`Signed in as ${user.email}.`, 'success');
      onAuthenticated(user);
    } catch (err: any) {
      setError(err.message || 'Google sign-in was cancelled or failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.forgotPassword(email);
      setIssuedPreviewCode(res.verificationCode || null);
      setResetStep('verify');
      notify(res.message, 'info');
    } catch (err: any) {
      setError(err.message || 'Could not request password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.resetPassword({ email, code: resetCode, newPassword });
      notify(res.message, 'success');
      setPassword('');
      setResetCode('');
      setNewPassword('');
      setIssuedPreviewCode(null);
      setResetStep('request');
      setMode('login');
    } catch (err: any) {
      setError(err.message || 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-between px-4 py-8 sm:px-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark size={30} />
          <span className="font-display text-xl tracking-tight text-[#242333]">BriefReady</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode('login');
            }}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-[#F5F1FF] text-[#242333]' : 'text-[#5A5870] hover:text-[#242333]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMode('signup');
            }}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
              mode === 'signup' ? 'bg-[#F5F1FF] text-[#242333]' : 'text-[#5A5870] hover:text-[#242333]'
            }`}
          >
            Create account
          </button>
        </div>
      </header>

      <main className="w-full max-w-md mx-auto my-auto py-8">
        <div className="rounded-2xl border border-[#E7E5F0] bg-white p-7 sm:p-8 shadow-sm">
          <h1 className="font-display text-2xl sm:text-3xl text-[#242333] mb-1.5">
            {mode === 'login' && 'Sign in to BriefReady'}
            {mode === 'signup' && 'Create your workspace'}
            {mode === 'forgot' && 'Reset your password'}
          </h1>
          <p className="text-sm text-[#5A5870] mb-6">
            {mode === 'login' && 'Access your saved requirement analyses, baselines, and project briefs.'}
            {mode === 'signup' && 'Set up an account to manage client requirement pipelines and exports.'}
            {mode === 'forgot' && 'Verify your email address to issue a new password.'}
          </p>

          {error && (
            <div className="mb-5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
              {error}
            </div>
          )}

          {mode !== 'forgot' && googleSignInAvailable && (
            <>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-[#E7E5F0] bg-white px-4 py-2.5 text-sm font-medium text-[#242333] hover:bg-[#FAFAFA] transition-colors disabled:opacity-60"
              >
                {googleLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#7C5DFA]" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E7E5F0]" />
                <span className="text-xs text-[#5A5870]">or</span>
                <div className="h-px flex-1 bg-[#E7E5F0]" />
              </div>
            </>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#242333] mb-1.5">
                  Work email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5A5870] absolute left-3.5 top-3" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@studio.com"
                    className="w-full rounded-xl border border-[#E7E5F0] pl-10 pr-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-medium text-[#242333]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setResetStep('request');
                      setMode('forgot');
                    }}
                    className="text-xs text-[#7C5DFA] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5A5870] absolute left-3.5 top-3" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-[#E7E5F0] pl-10 pr-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white py-2.5 px-4 text-sm font-medium transition-colors disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Sign in</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {mode === 'signup' && (
            <form onSubmit={handleSignupSubmit} className="space-y-4">
              <div>
                <label htmlFor="signup-name" className="block text-xs font-medium text-[#242333] mb-1.5">
                  Full name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#5A5870] absolute left-3.5 top-3" />
                  <input
                    id="signup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Mehta"
                    className="w-full rounded-xl border border-[#E7E5F0] pl-10 pr-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="signup-company" className="block text-xs font-medium text-[#242333] mb-1.5">
                    Agency / Company
                  </label>
                  <input
                    id="signup-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                  />
                </div>
                <div>
                  <label htmlFor="signup-role" className="block text-xs font-medium text-[#242333] mb-1.5">
                    Role
                  </label>
                  <input
                    id="signup-role"
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Product Lead"
                    className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-email" className="block text-xs font-medium text-[#242333] mb-1.5">
                  Work email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5A5870] absolute left-3.5 top-3" />
                  <input
                    id="signup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@studio.com"
                    className="w-full rounded-xl border border-[#E7E5F0] pl-10 pr-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-xs font-medium text-[#242333] mb-1.5">
                  Password (minimum 8 characters)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#5A5870] absolute left-3.5 top-3" />
                  <input
                    id="signup-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full rounded-xl border border-[#E7E5F0] pl-10 pr-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white py-2.5 px-4 text-sm font-medium transition-colors disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Create account</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <div className="space-y-4">
              {resetStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-medium text-[#242333] mb-1.5">
                      Account email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#5A5870] absolute left-3.5 top-3" />
                      <input
                        id="reset-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@agency.com"
                        className="w-full rounded-xl border border-[#E7E5F0] pl-10 pr-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white py-2.5 px-4 text-sm font-medium transition-colors disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Request verification code</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  {issuedPreviewCode && (
                    <div className="rounded-xl border border-[#E7E5F0] bg-[#F5F1FF] p-3.5 text-xs text-[#242333]">
                      <div className="font-medium mb-1">Verification code issued</div>
                      <div>
                        Enter code <span className="font-mono-tabular font-semibold">{issuedPreviewCode}</span> below within 15 minutes to update your password.
                      </div>
                    </div>
                  )}
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-medium text-[#242333] mb-1.5">
                      6-digit verification code
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#5A5870] absolute left-3.5 top-3" />
                      <input
                        id="reset-code"
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="123456"
                        className="w-full rounded-xl border border-[#E7E5F0] pl-10 pr-3.5 py-2.5 text-sm font-mono-tabular text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-xs font-medium text-[#242333] mb-1.5">
                      New password (8+ characters)
                    </label>
                    <input
                      id="reset-new-pw"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full rounded-xl border border-[#E7E5F0] px-3.5 py-2.5 text-sm text-[#242333] focus:outline-none focus:border-[#A78BFA] focus:ring-2 focus:ring-[#F5F1FF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#242333] hover:bg-[#35344A] text-white py-2.5 px-4 text-sm font-medium transition-colors disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Update password</span>
                  </button>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('login');
                }}
                className="w-full text-center text-xs text-[#5A5870] hover:text-[#242333] pt-2"
              >
                Back to sign in
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-[#5A5870] flex items-center justify-between">
        <span>BriefReady</span>
        <span>Scope Engineering Workspace</span>
      </footer>
    </div>
  );
}
