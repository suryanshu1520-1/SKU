import React, { useState } from 'react';
import { ArrowLeft, CircleAlert, CircleCheck } from 'lucide-react';
import { fetchWithAuth } from '../lib/api';
import { supabase } from '../lib/supabase';
import BrandLogo from './BrandLogo';
import { Button, Field, Notice, PasswordField, Segmented, fieldClass } from './ui';
import { SUPPORT_OPEN } from '../lib/support';

function GoogleMark() {
  return (
    <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
    </svg>
  );
}

interface LoginProps {
  onAuthenticated: (email: string, name: string, uuid?: string) => void;
  onNavigateManifesto?: () => void;
  onNavigateLegal?: (type: 'privacy' | 'terms' | 'refund') => void;
}

export default function Login({ onAuthenticated, onNavigateManifesto, onNavigateLegal }: LoginProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const [status, setStatus] = useState<'idle' | 'loading' | 'success'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = forgotEmail.trim() || email.trim();
    if (!targetEmail) {
      setErrorMsg('Enter the email you signed up with.');
      return;
    }
    setStatus('loading');
    setErrorMsg('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${window.location.origin}/?type=recovery`,
      });
      if (error) throw error;
      setForgotSent(true);
      setStatus('success');
    } catch (err: any) {
      setErrorMsg(err.message || 'The link could not be sent. Please try again.');
      setStatus('idle');
    }
  };

  const handleAuthentication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setStatus('loading');
    setErrorMsg('');

    try {
      const cleanedEmail = email.toLowerCase().trim();

      if (isSignUp) {
        const response = await fetchWithAuth('/api/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: cleanedEmail,
            password: password,
            name: name,
          }),
        });

        const contentType = response.headers.get('content-type');
        let data: any = {};

        if (contentType && contentType.includes('application/json')) {
          data = await response.json();
        } else {
          throw new Error(`Our server had a problem (${response.status}). Please try again in a moment.`);
        }

        if (!response.ok) {
          throw new Error(data.error || 'Your account could not be created. Please try again.');
        }
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanedEmail,
        password: password,
      });

      if (authError) {
        throw new Error(authError.message || 'That email and password do not match.');
      }

      if (!authData.session || !authData.user) {
        throw new Error('We could not sign you in. Please try again.');
      }

      setStatus('success');

      const matchedName = authData.user.user_metadata?.name || name || cleanedEmail.split('@')[0];
      const matchedEmail = authData.user.email || cleanedEmail;

      localStorage.setItem('tark_session_email', matchedEmail);
      localStorage.setItem('tark_session_name', matchedName);
      if (authData.user.id) {
        localStorage.setItem('tark_session_user_id', authData.user.id);
      }

      setTimeout(() => {
        onAuthenticated(matchedEmail, matchedName, authData.user.id);
      }, 400);

    } catch (err: any) {
      console.warn("Authentication Phase Exception:", err);
      let displayError = err.message || '';
      if (displayError.includes('Database error saving new user')) {
        displayError = 'Your account already exists. Please sign in.';
      } else if (displayError.includes('signup_disabled')) {
        displayError = 'New accounts are closed right now. If you already have one, sign in.';
      }
      setErrorMsg(displayError || 'That email and password do not match. Check them and try again.');
      setStatus('idle');
    }
  };

  const handleGoogleSignIn = async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      console.warn("Google OAuth Exception:", err);
      setErrorMsg(err.message || 'Google sign-in did not start. Please try again.');
      setStatus('idle');
    }
  };

  const busy = status !== 'idle';
  const switchMode = (next: 'signin' | 'signup') => {
    setIsSignUp(next === 'signup');
    setErrorMsg('');
  };
  const error = errorMsg && <Notice tone="bad" icon={CircleAlert} role="alert">{errorMsg}</Notice>;

  return (
    <div className="mx-auto w-full max-w-sm py-4 md:py-12">
      <div className="mb-8 text-center">
        <BrandLogo size="lg" showSubtitle={false} />
        <h1 className="mt-6 font-serif text-3xl font-medium leading-tight tracking-tight text-ink">
          {forgotPasswordMode ? 'Reset your password' : isSignUp ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">
          {forgotPasswordMode
            ? 'We will email you a link to choose a new one.'
            : isSignUp
              ? 'Save your tests, notes and rank in one place.'
              : 'Sign in to pick up where you left off.'}
        </p>
      </div>

      {forgotPasswordMode ? (
        <form onSubmit={handleForgotPassword} className="space-y-5">
          {forgotSent ? (
            <Notice tone="good" icon={CircleCheck} role="status">
              Check your inbox. If {forgotEmail || 'that email'} has an account, the link is on its way.
            </Notice>
          ) : (
            <>
              <Field label="Email">
                {(id) => <input id={id} type="email" required autoComplete="email" autoFocus value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} disabled={busy} className={fieldClass} />}
              </Field>
              {error}
              <Button type="submit" variant="primary" size="lg" loading={status === 'loading'} className="w-full">Send the link</Button>
            </>
          )}
          <Button
            variant="quiet"
            icon={ArrowLeft}
            className="w-full"
            onClick={() => {
              setForgotPasswordMode(false);
              setErrorMsg('');
              setForgotSent(false);
              setStatus('idle');
            }}
          >
            Back to sign in
          </Button>
        </form>
      ) : (
        <>
          <Segmented<'signin' | 'signup'>
            label="Sign in or create an account"
            className="mb-6 flex w-full"
            value={isSignUp ? 'signup' : 'signin'}
            onChange={switchMode}
            items={[{ id: 'signin', label: 'Sign in' }, { id: 'signup', label: 'Create account' }]}
          />
          <Button size="lg" className="w-full" disabled={busy} onClick={handleGoogleSignIn}>
            <GoogleMark />
            Continue with Google
          </Button>
          <div className="my-6 flex items-center gap-3 text-ui text-ink-3">
            <span className="h-px flex-1 bg-line" />
            or use your email
            <span className="h-px flex-1 bg-line" />
          </div>
          <form onSubmit={handleAuthentication} className="space-y-5">
            {isSignUp && (
              <Field label="Name">
                {(id) => <input id={id} type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} disabled={busy} className={fieldClass} />}
              </Field>
            )}
            <Field label="Email">
              {(id) => <input id={id} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} className={fieldClass} />}
            </Field>
            <PasswordField
              label="Password"
              hint={isSignUp ? 'At least 6 characters' : undefined}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={setPassword}
              disabled={busy}
              action={
                !isSignUp && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotPasswordMode(true);
                      setForgotEmail(email);
                      setErrorMsg('');
                      setForgotSent(false);
                    }}
                    className="text-ui text-cyan hover:underline cursor-pointer"
                  >
                    Forgot it?
                  </button>
                )
              }
            />
            {error}
            <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">{isSignUp ? 'Create account' : 'Sign in'}</Button>
          </form>
        </>
      )}

      <p className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-line pt-5 text-ui text-ink-3">
        {onNavigateManifesto && <button type="button" onClick={onNavigateManifesto} className="hover:text-ink cursor-pointer">{SUPPORT_OPEN ? 'Support Tark' : 'Why Tark'}</button>}
        {(['terms', 'privacy', 'refund'] as const).map((type) => (
          <a
            key={type}
            href={`/${type}`}
            onClick={(event) => {
              event.preventDefault();
              onNavigateLegal?.(type);
            }}
            className="text-ink-3 hover:text-ink"
          >
            {{ terms: 'Terms', privacy: 'Privacy', refund: 'Refunds' }[type]}
          </a>
        ))}
      </p>
    </div>
  );
}
