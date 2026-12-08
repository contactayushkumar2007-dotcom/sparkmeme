import { useState, useCallback, type FormEvent } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, ArrowLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import SmirkLogo from './SmirkLogo';

type Mode = 'login' | 'signup';

function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) {
    return 'Wrong email or password. Try again.';
  }
  if (m.includes('already registered') || m.includes('already exists')) {
    return 'That email already has an account. Log in instead.';
  }
  if (m.includes('rate limit')) {
    return 'Too many attempts. Wait a moment and try again.';
  }
  if (m.includes('password') && m.includes('at least')) {
    return 'Password must be at least 6 characters.';
  }
  if (m.includes('valid email')) {
    return 'Enter a valid email address.';
  }
  return message;
}

export default function LoginView() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetSending, setResetSending] = useState(false);

  if (!authLoading && session) {
    return <Navigate to="/" replace />;
  }

  const switchMode = useCallback(() => {
    setMode((m) => (m === 'login' ? 'signup' : 'login'));
    setError('');
    setNotice('');
  }, []);

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      setError('');
      setNotice('');

      if (!email.trim() || !password) {
        setError('Enter your email and password.');
        return;
      }

      setSubmitting(true);
      try {
        if (mode === 'signup') {
          const { data, error: err } = await supabase.auth.signUp({
            email: email.trim(),
            password,
          });
          if (err) throw err;
          // Email confirmation is off, so a session comes straight back.
          if (data.session) {
            navigate('/', { replace: true });
          } else {
            setNotice('Account created. You can log in now.');
            setMode('login');
          }
        } else {
          const { error: err } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (err) throw err;
          navigate('/', { replace: true });
        }
      } catch (err) {
        setError(
          friendlyError(err instanceof Error ? err.message : 'Something went wrong.')
        );
      } finally {
        setSubmitting(false);
      }
    },
    [email, password, mode, navigate]
  );

  const handleForgot = useCallback(async () => {
    setError('');
    setNotice('');
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Enter your email first, then tap forgot password.');
      return;
    }
    setResetSending(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(trimmed);
      if (err) throw err;
      setNotice('Reset email sent. Check your inbox.');
    } catch (err) {
      setError(
        friendlyError(err instanceof Error ? err.message : 'Could not send reset email.')
      );
    } finally {
      setResetSending(false);
    }
  }, [email]);

  return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-12 bg-black">
      <div className="w-full max-w-sm">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition-colors duration-150 mb-8"
        >
          <ArrowLeft size={14} strokeWidth={1.5} />
          Back
        </button>

        <div className="border border-neutral-700 rounded-2xl bg-black p-8 sm:p-10 animate-fade-in">
          <div className="flex flex-col items-center text-center mb-8">
            <SmirkLogo size={44} className="text-white mb-4" />
            <h1 className="font-display text-3xl font-extrabold tracking-tight lowercase text-white leading-none">
              {mode === 'login' ? 'welcome back' : 'join sparkmeme'}
            </h1>
            <p className="text-xs text-neutral-400 mt-3 leading-relaxed">
              {mode === 'login'
                ? 'log in to keep generating.'
                : 'create an account to start generating.'}
            </p>
          </div>

          <div className="flex border border-neutral-700 rounded-full p-0.5 mb-6">
            {(['login', 'signup'] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => m !== mode && switchMode()}
                className={`flex-1 py-1.5 text-xs rounded-full transition-colors duration-150 ${
                  mode === m
                    ? 'bg-white text-black font-semibold'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {m === 'login' ? 'log in' : 'sign up'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="email"
                className="block text-xs text-neutral-400 mb-1.5 lowercase"
              >
                email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-2.5 text-sm rounded-lg bg-black border border-neutral-700 text-white placeholder:text-neutral-600 focus:outline-none focus:border-white transition-colors duration-150"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs text-neutral-400 mb-1.5 lowercase"
              >
                password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-2.5 pr-11 text-sm rounded-lg bg-black border border-neutral-700 text-white placeholder:text-neutral-600 focus:outline-none focus:border-white transition-colors duration-150"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors duration-150"
                >
                  {showPassword ? (
                    <EyeOff size={16} strokeWidth={1.5} />
                  ) : (
                    <Eye size={16} strokeWidth={1.5} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs text-white bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 leading-relaxed animate-fade-in">
                {error}
              </p>
            )}
            {notice && !error && (
              <p className="text-xs text-neutral-300 border border-neutral-700 rounded-lg px-3 py-2 leading-relaxed animate-fade-in">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-semibold rounded-lg bg-white text-black hover:bg-neutral-200 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting && (
                <Loader2 size={14} strokeWidth={2} className="animate-spin" />
              )}
              {mode === 'login' ? 'log in' : 'create account'}
            </button>
          </form>

          {mode === 'login' && (
            <button
              type="button"
              onClick={handleForgot}
              disabled={resetSending}
              className="mt-5 w-full text-center text-xs text-neutral-400 underline underline-offset-2 hover:text-white transition-colors duration-150 disabled:opacity-50"
            >
              {resetSending ? 'sending…' : 'forgot password?'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
