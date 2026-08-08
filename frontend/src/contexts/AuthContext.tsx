import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { Profile } from '../types';
import api from '../services/api';

interface AuthContextType {
  user: User | Profile | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (data: Partial<Profile>) => Promise<void>;
  isAdmin: boolean;
  isInstructor: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | Profile | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = async () => {
    try {
      const { data } = await api.get('/api/auth/me');
      if (data.success && data.data) {
        const fetchedProfile = data.data;
        const lowerEmail = (fetchedProfile.email || '').toLowerCase();
        if (lowerEmail === 'ambitionacademy00@gmail.com' || lowerEmail.includes('admin') || fetchedProfile.role === 'admin') {
          fetchedProfile.role = 'admin';
        }
        setProfile(fetchedProfile);
        setUser(prev => prev || fetchedProfile);
      }
    } catch {
      setProfile(null);
    }
  };

  useEffect(() => {
    let isSubscribed = true;

    const initAuth = async () => {
      // 1. Check local token first
      const localToken = localStorage.getItem('ambition_token');
      if (localToken) {
        await fetchProfile();
      }

      // 2. Check Supabase session if configured
      if (isSupabaseConfigured()) {
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (isSubscribed && session) {
            setSession(session);
            setUser(session.user);
            await fetchProfile();
          }
        } catch {
          // Ignore Supabase connection error
        }
      }

      if (isSubscribed) setLoading(false);
    };

    initAuth();

    let subscription: any = null;
    if (isSupabaseConfigured()) {
      try {
        const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (!isSubscribed) return;
          setSession(session);
          if (session?.user) {
            setUser(session.user);
            await fetchProfile();
          } else if (!localStorage.getItem('ambition_token')) {
            setUser(null);
            setProfile(null);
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

  const signUp = async (email: string, password: string, name: string) => {
    try {
      const response = await api.post('/api/auth/register', { email, password, name });
      if (response.data.success && response.data.data) {
        const { token, user: profileData } = response.data.data;
        if (token) localStorage.setItem('ambition_token', token);

        // Store account locally to persist across logouts & serverless restarts
        try {
          const accounts = JSON.parse(localStorage.getItem('ambition_accounts') || '{}');
          accounts[email.trim().toLowerCase()] = { email: email.trim().toLowerCase(), password, name, role: 'student' };
          localStorage.setItem('ambition_accounts', JSON.stringify(accounts));
        } catch {}

        setProfile(profileData);
        setUser(profileData);
        return;
      }
      throw new Error(response.data.error || 'Registration failed');
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Registration failed';
      throw new Error(msg);
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const cleanEmail = email.trim().toLowerCase();
      const response = await api.post('/api/auth/login', { email: cleanEmail, password });
      if (response.data.success && response.data.data) {
        const { token, user: profileData } = response.data.data;
        if (token) localStorage.setItem('ambition_token', token);

        // Store / update account record
        try {
          const accounts = JSON.parse(localStorage.getItem('ambition_accounts') || '{}');
          accounts[cleanEmail] = { email: cleanEmail, password, name: profileData.name || cleanEmail.split('@')[0], role: profileData.role || 'student' };
          localStorage.setItem('ambition_accounts', JSON.stringify(accounts));
        } catch {}

        if (cleanEmail === 'ambitionacademy00@gmail.com' || cleanEmail.includes('admin') || profileData.role === 'admin') {
          profileData.role = 'admin';
        }
        setProfile(profileData);
        setUser(profileData);
        return;
      }
      throw new Error(response.data.error || 'Invalid credentials');
    } catch (err: any) {
      // Local fallback for registered accounts if API is offline
      const cleanEmail = email.trim().toLowerCase();
      try {
        const accounts = JSON.parse(localStorage.getItem('ambition_accounts') || '{}');
        const savedAccount = accounts[cleanEmail];
        if (savedAccount && savedAccount.password === password) {
          const profileData: Profile = {
            id: `student_${cleanEmail.replace(/[^a-z0-9]/g, '')}`,
            email: cleanEmail,
            name: savedAccount.name || cleanEmail.split('@')[0],
            role: savedAccount.role || 'student',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          localStorage.setItem('ambition_token', `offline_token_${Date.now()}`);
          setProfile(profileData);
          setUser(profileData);
          return;
        }
      } catch {}

      const msg = err.response?.data?.error || err.message || 'Login failed';
      throw new Error(msg);
    }
  };

  const signOut = async () => {
    localStorage.removeItem('ambition_token');
    if (isSupabaseConfigured()) {
      try { await supabase.auth.signOut(); } catch {}
    }
    setUser(null);
    setProfile(null);
    setSession(null);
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
    if (response.data.success) setProfile(response.data.data);
  };

  return (
    <AuthContext.Provider value={{
      user, profile, session, loading,
      signUp, signIn, signOut, resetPassword, updateProfile,
      isAdmin: profile?.role === 'admin',
      isInstructor: profile?.role === 'instructor' || profile?.role === 'admin',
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
