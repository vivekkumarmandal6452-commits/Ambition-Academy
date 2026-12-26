import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Profile } from '../types';
import api from '../services/api';

const PROFILE_CACHE_KEY = 'ambition_profile_cache';
const TOKEN_KEY = 'ambition_token';

interface AuthContextType {
  user: User | Profile | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, name: string) => Promise<Profile>;
  signIn: (email: string, password: string) => Promise<Profile>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (data: Partial<Profile>) => Promise<void>;
  isAdmin: boolean;
  isInstructor: boolean;
  isStudent: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const readCachedProfile = (): Profile | null => {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Profile;
    if (parsed && parsed.id && parsed.role) return parsed;
  } catch {}
  return null;
};

const writeCachedProfile = (p: Profile | null) => {
  try {
    if (p) localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(p));
    else localStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {}
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Hydrate immediately from cached verified profile if a token exists -> ZERO flicker, ZERO logout on refresh!
  const [user, setUser] = useState<User | Profile | null>(() => {
    return localStorage.getItem(TOKEN_KEY) ? readCachedProfile() : null;
  });
  const [profile, setProfile] = useState<Profile | null>(() => {
    return localStorage.getItem(TOKEN_KEY) ? readCachedProfile() : null;
  });
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(() => {
    // If token + cached profile are present, render immediately while verifying in background!
    return Boolean(localStorage.getItem(TOKEN_KEY) && !readCachedProfile());
  });

  const clearSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    writeCachedProfile(null);
    setProfile(null);
    setUser(null);
    setSession(null);
  };

  const fetchProfile = async (): Promise<Profile | null> => {
    try {
      const { data } = await api.get('/api/auth/me');
      if (data.success && data.data) {
        // STRICT: Always trust role strictly from verified backend response.
        const fetchedProfile: Profile = data.data;
        setProfile(fetchedProfile);
        setUser(fetchedProfile);
        writeCachedProfile(fetchedProfile);
        return fetchedProfile;
      }
      return readCachedProfile();
    } catch (err: any) {
      // ONLY log out on explicit 401 Unauthorized (expired/invalid/tampered token).
      // NEVER log out on temporary network error, timeout, cold start, or 5xx!
      const status = err?.response?.status;
      if (status === 401) {
        clearSession();
        return null;
      }
      return readCachedProfile();
    }
  };

  useEffect(() => {
    let isSubscribed = true;

    const initAuth = async () => {
      const localToken = localStorage.getItem(TOKEN_KEY);
      if (localToken) {
        await fetchProfile();
      } else if (isSupabaseConfigured()) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (isSubscribed && session) {
            setSession(session);
            setUser(session.user);
            await fetchProfile();
          }
        } catch {}
      }

      if (isSubscribed) setLoading(false);
    };

    initAuth();

    let subscription: any = null;
    if (isSupabaseConfigured()) {
      try {
        const { data } = supabase.auth.onAuthStateChange(async (event, sess) => {
          if (!isSubscribed) return;
          setSession(sess);
          if (sess?.user) {
            setUser(sess.user);
            await fetchProfile();
          } else if (event === 'SIGNED_OUT' && !localStorage.getItem(TOKEN_KEY)) {
            clearSession();
          }
          setLoading(false);
        });
        subscription = data.subscription;
      } catch {}
    }

    return () => {
      isSubscribed = false;
      subscription?.unsubscribe();
    };
  }, []);

  const signUp = async (email: string, password: string, name: string): Promise<Profile> => {
    try {
      const response = await api.post('/api/auth/register', { email, password, name });
      if (response.data.success && response.data.data) {
        const { token, user: profileData } = response.data.data;
        if (token) localStorage.setItem(TOKEN_KEY, token);
        writeCachedProfile(profileData);
        setProfile(profileData);
        setUser(profileData);
        return profileData as Profile;
      }
      throw new Error(response.data.error || 'Registration failed');
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Registration failed';
      throw new Error(msg);
    }
  };

  const signIn = async (email: string, password: string): Promise<Profile> => {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const response = await api.post('/api/auth/login', { email: cleanEmail, password });
      if (response.data.success && response.data.data) {
        const { token, user: profileData } = response.data.data;
        if (token) localStorage.setItem(TOKEN_KEY, token);
        writeCachedProfile(profileData);
        setProfile(profileData);
        setUser(profileData);
        return profileData as Profile;
      }
      throw new Error(response.data.error || 'Invalid credentials');
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Login failed';
      throw new Error(msg);
    }
  };

  const signOut = async () => {
    clearSession();
    if (isSupabaseConfigured()) {
      try { await supabase.auth.signOut(); } catch {}
    }
  };

  const resetPassword = async (email: string) => {
    if (isSupabaseConfigured()) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
    } else {
      throw new Error('Password reset requires active email provider.');
    }
  };

  const updateProfile = async (data: Partial<Profile>) => {
    const response = await api.put('/api/auth/profile', data);
    if (response.data.success && response.data.data) {
      setProfile(response.data.data);
      setUser(response.data.data);
      writeCachedProfile(response.data.data);
    }
  };

  const isAdmin = profile?.role === 'admin';
  const isInstructor = profile?.role === 'instructor';
  const isStudent = profile?.role === 'student';

  return (
    <AuthContext.Provider value={{
      user, profile, session, loading,
      signUp, signIn, signOut, resetPassword, updateProfile,
      isAdmin,
      isInstructor,
      isStudent,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
