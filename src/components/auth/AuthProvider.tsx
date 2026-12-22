'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Provider } from '@supabase/supabase-js';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { getSafeNextPath } from '@/lib/auth-redirect';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider: 'github' | 'google' | 'email';
}

interface AuthResult {
  error?: string;
  requiresEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  supabaseEnabled: boolean;
  githubProviderTokenAvailable: boolean;
  signInWithGitHub: (next?: string) => Promise<AuthResult>;
  connectPrivateRepositories: (next?: string) => Promise<AuthResult>;
  signInWithGoogle: (next?: string) => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string, name: string) => Promise<AuthResult>;
  resendSignupConfirmation: (email: string) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const notConfigured = 'Sign-in is not configured. Set up Supabase Auth to continue.';

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: false,
  supabaseEnabled: false,
  githubProviderTokenAvailable: false,
  signInWithGitHub: async () => ({ error: notConfigured }),
  connectPrivateRepositories: async () => ({ error: notConfigured }),
  signInWithGoogle: async () => ({ error: notConfigured }),
  signInWithEmail: async () => ({ error: notConfigured }),
  signUpWithEmail: async () => ({ error: notConfigured }),
  resendSignupConfirmation: async () => ({ error: notConfigured }),
  requestPasswordReset: async () => ({ error: notConfigured }),
  updatePassword: async () => ({ error: notConfigured }),
  signOut: async () => {},
});

function mapAuthUser(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}): AuthUser {
  const provider = user.app_metadata?.provider;
  return {
    id: user.id,
    email: user.email ?? '',
    name:
      (user.user_metadata?.full_name as string) ||
      (user.user_metadata?.user_name as string) ||
      user.email?.split('@')[0] ||
      'Developer',
    avatarUrl: user.user_metadata?.avatar_url as string | undefined,
    provider: provider === 'github' ? 'github' : provider === 'google' ? 'google' : 'email',
  };
}

function callbackUrl(next?: string): string {
  const url = new URL('/auth/callback', window.location.origin);
  url.searchParams.set('next', getSafeNextPath(next));
  return url.toString();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [githubProviderTokenAvailable, setGithubProviderTokenAvailable] = useState(false);
  const supabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    let mounted = true;
    const supabase = createSupabaseBrowserClient();

    if (!supabase) {
      setLoading(false);
      return () => {
        mounted = false;
      };
    }

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setLoading(false);
        return;
      }
      const session = data.session;
      setUser(session?.user ? mapAuthUser(session.user) : null);
      setGithubProviderTokenAvailable(Boolean(
        session?.user.app_metadata?.provider === 'github' && session.provider_token
      ));
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const currentUser = session?.user;
      setUser(currentUser ? mapAuthUser(currentUser) : null);
      setGithubProviderTokenAvailable(Boolean(
        currentUser?.app_metadata?.provider === 'github' && session?.provider_token
      ));
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithOAuth = async (
    provider: Provider,
    scopes: string,
    next?: string
  ): Promise<AuthResult> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return { error: notConfigured };

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        scopes,
        redirectTo: callbackUrl(next),
      },
    });
    return error ? { error: error.message } : {};
  };

  const signInWithGitHub = (next?: string) =>
    signInWithOAuth('github', 'read:user', next);

  const connectPrivateRepositories = async (
    next = '/settings?github=connected'
  ): Promise<AuthResult> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return { error: notConfigured };

    const redirectTo = callbackUrl(next);
    if (user?.provider === 'github') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: { scopes: 'read:user repo', redirectTo },
      });
      return error ? { error: error.message } : {};
    }

    const { data, error } = await supabase.auth.linkIdentity({
      provider: 'github',
      options: { scopes: 'read:user repo', redirectTo },
    });
    if (error) return { error: error.message };
    if (!data.url) return { error: 'GitHub authorization could not be started.' };
    window.location.assign(data.url);
    return {};
  };

  const signInWithGoogle = (next?: string) =>
    signInWithOAuth('google', 'email profile', next);

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<AuthResult> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return { error: notConfigured };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    name: string
  ): Promise<AuthResult> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return { error: notConfigured };

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: callbackUrl('/dashboard'),
      },
    });
    if (error) return { error: error.message };
    return { requiresEmailConfirmation: !data.session };
  };

  const resendSignupConfirmation = async (email: string): Promise<AuthResult> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return { error: notConfigured };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: callbackUrl('/dashboard') },
    });
    return error ? { error: error.message } : {};
  };

  const requestPasswordReset = async (email: string): Promise<AuthResult> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return { error: notConfigured };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: callbackUrl('/auth/reset-password'),
    });
    return error ? { error: error.message } : {};
  };

  const updatePassword = async (password: string): Promise<AuthResult> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return { error: notConfigured };
    const { error } = await supabase.auth.updateUser({ password });
    return error ? { error: error.message } : {};
  };

  const signOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    }
    setUser(null);
    setGithubProviderTokenAvailable(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        supabaseEnabled,
        githubProviderTokenAvailable,
        signInWithGitHub,
        connectPrivateRepositories,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resendSignupConfirmation,
        requestPasswordReset,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
