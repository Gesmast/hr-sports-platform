'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Loader2,
  Eye,
  EyeOff,
  ShieldCheck,
  Mail,
  Lock,
  User,
  CheckCircle2,
  Sparkles,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { SITE_CONFIG } from '@/lib/constants';
import { FabricBackground } from '@/components/auth/FabricBackground';

type AuthMode = 'options' | 'signin' | 'signup' | 'forgot';

function LoginFormContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialModeParam = searchParams.get('mode');
  const initialMode: AuthMode =
    initialModeParam === 'signup' || initialModeParam === 'signin' || initialModeParam === 'forgot'
      ? initialModeParam
      : 'options';

  const redirectTo = searchParams.get('redirectTo') || searchParams.get('redirect') || '/portal';

  // Core state
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  // OTP verification state
  const [otpValues, setOtpValues] = useState<string[]>(['', '', '', '', '', '']);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpType, setOtpType] = useState<'signup' | 'recovery' | 'email'>('signup');
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Password reset state (after verifying recovery code)
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Feedback state
  const [loginError, setLoginError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [generalMessage, setGeneralMessage] = useState<string | null>(null);

  // Animated Success transition
  const [isAnimatingSuccess, setIsAnimatingSuccess] = useState(false);

  const supabase = createClient();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Clear errors when switching modes
  useEffect(() => {
    setLoginError(null);
    setEmailError(null);
    setPasswordError(null);
    setGeneralMessage(null);
  }, [mode]);

  // Resend cooldown timer countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle Google OAuth
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setLoginError(null);
    try {
      const appUrl =
        typeof window !== 'undefined'
          ? window.location.origin
          : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${appUrl}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        setLoginError(error.message);
        setLoading(false);
      } else if (data?.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Google authentication failed.');
      setLoading(false);
    }
  };

  // Handle Primary Form Submission (Signin / Signup / Forgot)
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLoginError(null);
    setEmailError(null);
    setPasswordError(null);

    // Basic validation
    if (!email.includes('@')) {
      setEmailError('Please enter a valid business or club email address.');
      setLoading(false);
      return;
    }

    if (mode !== 'forgot' && password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      setLoading(false);
      return;
    }

    try {
      if (mode === 'signup') {
        const appUrl =
          typeof window !== 'undefined'
            ? window.location.origin
            : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${appUrl}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
            data: {
              full_name: displayName,
            },
          },
        });

        if (error) {
          setLoginError(error.message);
        } else {
          // Transition to 6-digit OTP verification screen
          setOtpType('signup');
          setIsVerifyingOtp(true);
          setOtpValues(['', '', '', '', '', '']);
          setResendCooldown(60);
          setGeneralMessage('A 6-digit confirmation code was sent to your email.');
        }
      } else if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          if (
            error.message.toLowerCase().includes('invalid login credentials') ||
            error.message.toLowerCase().includes('invalid credentials')
          ) {
            setPasswordError('Incorrect email or password.');
          } else {
            setLoginError(error.message);
          }
        } else {
          // Trigger successful animated screen
          setIsAnimatingSuccess(true);
          setTimeout(() => {
            router.push(redirectTo);
            router.refresh();
          }, 2000);
        }
      } else {
        // Forgot password mode
        const appUrl =
          typeof window !== 'undefined'
            ? window.location.origin
            : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${appUrl}/auth/callback?next=/reset-password`,
        });

        if (error) {
          setLoginError(error.message);
        } else {
          setOtpType('recovery');
          setIsVerifyingOtp(true);
          setOtpValues(['', '', '', '', '', '']);
          setResendCooldown(60);
          setGeneralMessage('A 6-digit password recovery code was sent to your email.');
        }
      }
    } catch (err: any) {
      setLoginError(err?.message || 'An unexpected authentication error occurred.');
    } finally {
      setLoading(false);
    }
  };

  // OTP Verification logic
  const verifyCode = async (token: string) => {
    if (loading) return;
    setLoading(true);
    setLoginError(null);

    try {
      const type = otpType === 'recovery' ? 'recovery' : 'signup';
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token,
        type: type as any,
      });

      if (error) {
        setLoginError(error.message || 'Verification code is invalid or has expired.');
        setOtpValues(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
      } else {
        if (otpType === 'signup' || otpType === 'email') {
          setIsVerifyingOtp(false);
          setIsAnimatingSuccess(true);
          setTimeout(() => {
            router.push(redirectTo);
            router.refresh();
          }, 2000);
        } else {
          // Recovery: proceed to set new password
          setIsVerifyingOtp(false);
          setIsResettingPassword(true);
        }
      }
    } catch (err: any) {
      setLoginError(err?.message || 'An error occurred during verification.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = otpValues.join('');
    if (token.length < 6) {
      setLoginError('Please enter all 6 digits of the verification code.');
      return;
    }
    await verifyCode(token);
  };

  // Auto-verify OTP when all 6 digits are entered
  useEffect(() => {
    const token = otpValues.join('');
    if (token.length === 6 && isVerifyingOtp && !loading) {
      verifyCode(token);
    }
  }, [otpValues, isVerifyingOtp, loading]);

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return;
    setLoading(true);
    setLoginError(null);

    try {
      let error = null;
      if (otpType === 'signup') {
        const res = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: displayName } },
        });
        error = res.error;
      } else if (otpType === 'recovery') {
        const res = await supabase.auth.resetPasswordForEmail(email);
        error = res.error;
      } else {
        const res = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
        error = res.error;
      }

      if (error) {
        setLoginError(error.message);
      } else {
        setResendCooldown(60);
        setOtpValues(['', '', '', '', '', '']);
        setGeneralMessage('A new 6-digit verification code has been dispatched.');
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Failed to resend verification code.');
    } finally {
      setLoading(false);
    }
  };

  // Handle OTP Inputs
  const handleOtpChange = (index: number, value: string) => {
    if (!/^[0-9]?$/.test(value)) return;
    const newOtp = [...otpValues];
    newOtp[index] = value;
    setOtpValues(newOtp);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpValues[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6);
    if (!pastedData) return;

    const newOtp = [...otpValues];
    for (let i = 0; i < pastedData.length; i++) {
      newOtp[i] = pastedData[i];
    }
    setOtpValues(newOtp);

    const focusIndex = Math.min(pastedData.length, 5);
    inputRefs.current[focusIndex]?.focus();
  };

  // Handle New Password Save
  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    setLoginError(null);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setLoginError(error.message);
      } else {
        setIsResettingPassword(false);
        setIsAnimatingSuccess(true);
        setTimeout(() => {
          router.push(redirectTo);
          router.refresh();
        }, 2000);
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Error updating password.');
    } finally {
      setLoading(false);
    }
  };

  // Dynamic Titles & Subtitles
  const getTitles = () => {
    if (isVerifyingOtp) {
      if (otpType === 'signup') {
        return {
          title: 'Verify Your Email',
          subtitle: `Enter the 6-digit verification code dispatched to ${email}.`,
        };
      } else if (otpType === 'email') {
        return {
          title: 'Security Login Code',
          subtitle: `Enter the 6-digit one-time access code sent to ${email}.`,
        };
      } else {
        return {
          title: 'Reset Password Code',
          subtitle: `Enter the 6-digit recovery code sent to ${email}.`,
        };
      }
    }

    if (isResettingPassword) {
      return {
        title: 'Set New Password',
        subtitle: 'Enter a secure password for your HR Sports client portal account.',
      };
    }

    if (mode === 'signin') {
      return {
        title: 'Client Portal Sign In',
        subtitle: 'Access your active apparel orders, tech pack approvals, and shipment tracking.',
      };
    }

    if (mode === 'signup') {
      return {
        title: 'Create Client Account',
        subtitle: 'Register to manage bulk sportswear manufacturing, request instant quotes, and track production.',
      };
    }

    if (mode === 'forgot') {
      return {
        title: 'Password Recovery',
        subtitle: 'Enter your registered work email to receive a secure password recovery code.',
      };
    }

    return {
      title: 'Welcome to HR Sports',
      subtitle: 'Official OEM athletic apparel & custom sportswear manufacturing portal.',
    };
  };

  // Render Full Screen Animated Success Screen
  if (isAnimatingSuccess) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-2xl text-white select-none">
        <div className="max-w-md w-full mx-4 p-10 bg-zinc-950/90 border border-white/10 rounded-3xl text-center shadow-2xl relative overflow-hidden">
          <div className="w-16 h-16 bg-white/10 rounded-2xl border border-white/20 flex items-center justify-center mx-auto mb-6 text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight mb-2">Authenticated Successfully</h2>
          <p className="text-zinc-400 text-sm leading-relaxed mb-8">
            Loading your production pipeline and client orders...
          </p>
          <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden mx-auto">
            <div className="h-full bg-white rounded-full animate-pulse w-full" />
          </div>
        </div>
      </div>
    );
  }

  const { title, subtitle } = getTitles();

  return (
    <div className="min-h-screen relative flex flex-col justify-between items-center py-8 px-4 font-sans antialiased overflow-x-hidden selection:bg-white selection:text-black">
      {/* Interactive Athletic Textile Background (Silky Wave Canvas) */}
      <FabricBackground initialFabric="aerovent" showControls={true} />

      {/* Top Header Brand Navigation */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between relative z-10 pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-xl border border-white/10 text-white/80 hover:text-white transition-all text-xs font-mono tracking-wider uppercase group"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
          <span>Back to Factory Site</span>
        </Link>

        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-[11px] font-mono uppercase tracking-widest text-zinc-300">
            Production Node Active
          </span>
        </div>
      </div>

      {/* Main Centered Executive Login Card */}
      <div className="w-full max-w-[440px] my-auto relative z-10 pt-4 pb-8">
        <div className="bg-white/95 dark:bg-zinc-950/90 backdrop-blur-2xl border border-black/10 dark:border-white/15 rounded-3xl shadow-[0_24px_60px_rgba(0,0,0,0.35)] p-7 sm:p-9 relative overflow-hidden transition-all duration-300">
          
          {/* Subtle Top Accent Sheen */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white/40 to-transparent" />

          {/* Brand Emblem & Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-black dark:bg-white text-white dark:text-black shadow-lg mb-3">
              <span className="font-black text-xl tracking-tighter">HR</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600 dark:text-zinc-300 font-bold mb-2">
              <Layers className="w-3 h-3" />
              <span>OEM Client Portal</span>
            </div>

            <h1 className="text-2xl sm:text-2xl font-black text-zinc-900 dark:text-white tracking-tight">
              {title}
            </h1>
            <p className="text-xs sm:text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed max-w-sm mx-auto">
              {subtitle}
            </p>
          </div>

          {/* Feedback Banners */}
          {loginError && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium leading-relaxed">
              {loginError}
            </div>
          )}
          {generalMessage && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
              <span>{generalMessage}</span>
            </div>
          )}

          {/* ── 1. OTP Verification Form ─────────────────────────────── */}
          {isVerifyingOtp && (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider text-center">
                  6-Digit Verification Code
                </label>
                <div className="flex justify-between gap-2 max-w-xs mx-auto py-2">
                  {otpValues.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className="w-11 h-13 text-center text-xl font-bold font-mono bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-xl focus:border-black dark:focus:border-white focus:ring-2 focus:ring-black/10 dark:focus:ring-white/20 outline-none text-zinc-900 dark:text-white transition-all shadow-inner"
                      disabled={loading}
                      autoFocus={idx === 0}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || otpValues.join('').length < 6}
                className="w-full py-3.5 px-4 bg-black dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-black font-bold text-xs uppercase tracking-wider rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirm & Authenticate'}
              </button>

              <div className="flex items-center justify-between text-xs text-zinc-500 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsVerifyingOtp(false);
                    setOtpValues(['', '', '', '', '', '']);
                  }}
                  className="hover:underline cursor-pointer"
                >
                  Change Email
                </button>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || loading}
                  className="font-semibold text-zinc-900 dark:text-white hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
                </button>
              </div>
            </form>
          )}

          {/* ── 2. Password Reset Form ───────────────────────────────── */}
          {isResettingPassword && (
            <form onSubmit={handleSaveNewPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-sm focus:border-black dark:focus:border-white outline-none pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {passwordError && <p className="text-red-500 text-xs mt-1">{passwordError}</p>}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 bg-black dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-black font-bold text-xs uppercase tracking-wider rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save New Password & Enter'}
              </button>
            </form>
          )}

          {/* ── 3. Options Mode (Initial Landing) ─────────────────────── */}
          {!isVerifyingOtp && !isResettingPassword && mode === 'options' && (
            <div className="space-y-4">
              {/* Google OAuth Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-xl font-semibold text-xs text-zinc-900 dark:text-white transition duration-200 cursor-pointer disabled:opacity-50 shadow-sm"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center justify-center my-3">
                <div className="border-t border-zinc-200 dark:border-zinc-800 w-full" />
                <span className="bg-white dark:bg-zinc-950 px-3 text-[10px] font-mono uppercase tracking-widest text-zinc-400 relative">
                  Or corporate account
                </span>
              </div>

              <button
                type="button"
                onClick={() => setMode('signin')}
                className="w-full py-3 px-4 bg-black dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-black font-bold text-xs uppercase tracking-wider rounded-xl transition shadow-md cursor-pointer flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4" />
                <span>Sign In with Email</span>
              </button>

              <button
                type="button"
                onClick={() => setMode('signup')}
                className="w-full py-2.5 px-4 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-semibold text-xs rounded-xl transition cursor-pointer"
              >
                Register New Client Account
              </button>
            </div>
          )}

          {/* ── 4. Sign In / Sign Up / Forgot Form ───────────────────── */}
          {!isVerifyingOtp && !isResettingPassword && mode !== 'options' && (
            <form onSubmit={handleAuth} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    Your Name / Organization
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. John Doe (Apex Club)"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs sm:text-sm focus:border-black dark:focus:border-white outline-none"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  Corporate / Team Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="buyer@yourclub.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs sm:text-sm focus:border-black dark:focus:border-white outline-none"
                    required
                  />
                </div>
                {emailError && <p className="text-red-500 text-xs mt-1">{emailError}</p>}
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">Password</label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => setMode('forgot')}
                        className="text-[11px] font-medium text-zinc-500 hover:text-black dark:hover:text-white hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs sm:text-sm focus:border-black dark:focus:border-white outline-none"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordError && <p className="text-red-500 text-xs mt-1">{passwordError}</p>}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 bg-black dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-black font-bold text-xs uppercase tracking-wider rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 mt-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : mode === 'signin' ? (
                  <>
                    <span>Enter Production Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : mode === 'signup' ? (
                  <>
                    <span>Continue & Send 6-Digit OTP</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  'Send Recovery Code'
                )}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setMode('options')}
                  className="inline-flex items-center text-xs text-zinc-500 hover:text-black dark:hover:text-white hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                  Back to login options
                </button>
              </div>
            </form>
          )}

          {/* Legal micro-copy */}
          <div className="mt-6 pt-4 border-t border-zinc-200 dark:border-zinc-800 text-center">
            <p className="text-[10px] text-zinc-500 leading-relaxed">
              By accessing the portal, you agree to our{' '}
              <Link href="/terms-of-service" className="underline hover:text-black dark:hover:text-white">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy-policy" className="underline hover:text-black dark:hover:text-white">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Footer Details */}
      <div className="w-full max-w-md mx-auto text-center text-xs font-mono text-zinc-400 relative z-10 pb-1">
        <div className="flex items-center justify-center gap-6">
          <Link href="/contact" className="hover:underline hover:text-white transition-colors">
            Factory Support
          </Link>
          <span className="text-zinc-600">•</span>
          <Link href="/privacy-policy" className="hover:underline hover:text-white transition-colors">
            Privacy Policy
          </Link>
          <span className="text-zinc-600">•</span>
          <Link href="/terms-of-service" className="hover:underline hover:text-white transition-colors">
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-black">
          <Loader2 className="w-8 h-8 animate-spin text-white" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
