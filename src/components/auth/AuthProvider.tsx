'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { createSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  provider: 'github' | 'email' | 'local';
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  supabaseEnabled: boolean;
  signInWithGitHub: () => Promise<{ error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ error?: string }>;
  signUpWithEmail: (email: string, password: string, name: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: false,
  supabaseEnabled: false,
  signInWithGitHub: async () => ({ error: 'Not configured' }),
  signInWithEmail: async () => ({ error: 'Not configured' }),
  signUpWithEmail: async () => ({ error: 'Not configured' }),
  signOut: async () => {},
});

const LOCAL_SESSION_KEY = 'codecity:local-user:v1';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const supabaseEnabled = isSupabaseConfigured();

  useEffect(() => {
    let mounted = true;
    const supabase = createSupabaseBrowserClient();

    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        if (!mounted) return;
        if (data.user) {
          setUser({
            id: data.user.id,
            email: data.user.email ?? '',
            name:
              (data.user.user_metadata?.full_name as string) ||
              (data.user.user_metadata?.user_name as string) ||
              data.user.email?.split('@')[0] ||
              'Developer',
            avatarUrl: data.user.user_metadata?.avatar_url as string | undefined,
            provider:
              data.user.app_metadata?.provider === 'github' ? 'github' : 'email',
          });
        }
        setLoading(false);
      });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return;
        const u = session?.user;
        if (u) {
          setUser({
            id: u.id,
            email: u.email ?? '',
            name:
              (u.user_metadata?.full_name as string) ||
              (u.user_metadata?.user_name as string) ||
              u.email?.split('@')[0] ||
              'Developer',
            avatarUrl: u.user_metadata?.avatar_url as string | undefined,
            provider: u.app_metadata?.provider === 'github' ? 'github' : 'email',
          });
        } else {
          setUser(null);
        }
      });

      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    }

    // Read local browser preview profile if Supabase is not configured yet
    try {
      const saved = window.localStorage.getItem(LOCAL_SESSION_KEY);
      if (saved) {
        setUser(JSON.parse(saved) as AuthUser);
      }
    } catch {
      // ignore
    }
    setLoading(false);
    return () => {
      mounted = false;
    };
  }, []);

  const signInWithGitHub = async (): Promise<{ error?: string }> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      return {
        error:
          'GitHub OAuth requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your environment.',
      };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        scopes: 'read:user repo',
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) return { error: error.message };
    return {};
  };

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<{ error?: string }> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      if (!email.includes('@') || password.length < 6) {
        return { error: 'Enter a valid email and a password of at least 6 characters.' };
      }
      const localUser: AuthUser = {
        id: 'local-profile',
        email,
        name: email.split('@')[0],
        provider: 'local',
      };
      setUser(localUser);
      window.localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(localUser));
      return {};
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    name: string
  ): Promise<{ error?: string }> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      if (!email.includes('@') || password.length < 6) {
        return { error: 'Enter a valid email and a password of at least 6 characters.' };
      }
      const localUser: AuthUser = {
        id: 'local-profile',
        email,
        name: name.trim() || email.split('@')[0],
        provider: 'local',
      };
      setUser(localUser);
      window.localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(localUser));
      return {};
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name.trim() },
      },
    });
    if (error) return { error: error.message };
    return {};
  };

  const signOut = async () => {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    try {
      window.localStorage.removeItem(LOCAL_SESSION_KEY);
    } catch {
      // ignore
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        supabaseEnabled,
        signInWithGitHub,
        signInWithEmail,
        signUpWithEmail,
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
