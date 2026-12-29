import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { supabaseAdmin } from '../config/supabase';
import { sendSuccess, sendError } from '../utils/response';
import { generateToken } from '../utils/jwt';
import { userStore } from '../store/userStore';
import { Profile } from '../types';

const CANONICAL_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'ambitionacademy00@gmail.com').trim().toLowerCase();
const CANONICAL_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AmbitionAcademy@00';

const isSupabaseReady = () =>
  Boolean(process.env.SUPABASE_URL) &&
  Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) &&
  !process.env.SUPABASE_SERVICE_ROLE_KEY!.includes('your-supabase');

const sanitizeUser = (u: any): Profile => ({
  id: u.id,
  email: u.email,
  name: u.name || u.email.split('@')[0],
  phone: u.phone,
  avatar_url: u.avatar_url,
  role: u.role === 'admin' ? 'admin' : u.role === 'instructor' ? 'instructor' : 'student',
  education: u.education,
  bio: u.bio,
  is_active: u.is_active !== false,
  created_at: u.created_at || new Date().toISOString(),
  updated_at: u.updated_at || new Date().toISOString(),
});

// POST /api/auth/register — ALWAYS registers as 'student' (strict role isolation)
export const register = async (req: Request, res: Response) => {
  try {
    const { email, password, name = '' } = req.body;

    if (!email || !password) {
      sendError(res, 'Email and password are required', 400);
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();

    if (cleanEmail === CANONICAL_ADMIN_EMAIL) {
      sendError(res, 'This email is reserved for the system administrator.', 403);
      return;
    }

    if (String(password).length < 6) {
      sendError(res, 'Password must be at least 6 characters', 400);
      return;
    }

    const cleanName = String(name).trim() || cleanEmail.split('@')[0];
    // STRICT: Self-registration always receives 'student' role, ignoring any client-sent role field.
    const assignedRole = 'student' as const;

    // 1. Try Supabase Admin Auth creation if configured
    if (isSupabaseReady()) {
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: { name: cleanName },
      });

      if (!authError && authData?.user) {
        const userId = authData.user.id;
        const { data: profileData } = await supabaseAdmin
          .from('profiles')
          .upsert({
            id: userId,
            email: cleanEmail,
            name: cleanName,
            role: assignedRole,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .select()
          .single();

        const profile = sanitizeUser(profileData || { id: userId, email: cleanEmail, name: cleanName, role: assignedRole });
        const token = generateToken({ id: profile.id, email: profile.email, role: profile.role, name: profile.name });
        sendSuccess(res, { token, user: profile }, 'Registration successful', 201);
        return;
      }
    }

    // 2. Local persistent user store fallback
    const existing = userStore.getByEmail(cleanEmail);
    if (existing) {
      sendError(res, 'An account with this email already exists', 409);
      return;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const userId = `stu_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();
    const created = userStore.add({
      id: userId,
      email: cleanEmail,
      name: cleanName,
      passwordHash,
      role: assignedRole,
      is_active: true,
      last_login_at: now,
      login_count: 1,
    });

    const profile = sanitizeUser(created);
    const token = generateToken({ id: profile.id, email: profile.email, role: profile.role, name: profile.name });
    sendSuccess(res, { token, user: profile }, 'Registration successful', 201);
  } catch (err: any) {
    sendError(res, err?.message || 'Registration failed', 500);
  }
};

// POST /api/auth/login — strict role separation & exact admin verification
export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      sendError(res, 'Email and password are required', 400);
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();

    // 1. Canonical Master Admin account check (exact email match only — NO wildcard includes('admin'))
    if (cleanEmail === CANONICAL_ADMIN_EMAIL) {
      if (password !== CANONICAL_ADMIN_PASSWORD) {
        sendError(res, 'Invalid administrator credentials', 401);
        return;
      }

      const adminProfile: Profile = {
        id: 'admin_master_001',
        email: CANONICAL_ADMIN_EMAIL,
        name: 'Ambition Master Admin',
        role: 'admin',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const token = generateToken({
        id: adminProfile.id,
        email: adminProfile.email,
        role: 'admin',
        name: adminProfile.name,
      });

      sendSuccess(res, { token, user: adminProfile }, 'Admin login successful');
      return;
    }

    // 2. Supabase Password Auth (if configured)
    if (isSupabaseReady()) {
      const { data: authData, error: authError } = await supabaseAdmin.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (!authError && authData?.user) {
        const userId = authData.user.id;
        const { data: profileData } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single();

        if (profileData && profileData.is_active === false) {
          sendError(res, 'Your account has been deactivated. Contact Ambition Academy support.', 403);
          return;
        }

        const profile = sanitizeUser(profileData || {
          id: userId,
          email: authData.user.email || cleanEmail,
          name: authData.user.user_metadata?.name || cleanEmail.split('@')[0],
          role: 'student',
        });

        // Always sync logged-in student into local userStore so Admin Users & Recent Students show them immediately
        userStore.recordLogin({
          id: profile.id,
          email: profile.email,
          name: profile.name,
          role: profile.role,
          avatar_url: profile.avatar_url,
        });

        const token = generateToken({ id: profile.id, email: profile.email, role: profile.role, name: profile.name });
        sendSuccess(res, { token, user: profile }, 'Login successful');
        return;
      }
    }

    // 3. Persistent local store check (bcrypt hashed)
    const localUser = userStore.getByEmail(cleanEmail);
    if (localUser && localUser.passwordHash) {
      if (!localUser.is_active) {
        sendError(res, 'Your account has been deactivated. Contact Ambition Academy support.', 403);
        return;
      }
      const match = await bcrypt.compare(String(password), localUser.passwordHash);
      if (match) {
        userStore.recordLogin({
          id: localUser.id,
          email: localUser.email,
          name: localUser.name,
          role: localUser.role,
          avatar_url: localUser.avatar_url,
        });
        const profile = sanitizeUser(localUser);
        const token = generateToken({ id: profile.id, email: profile.email, role: profile.role, name: profile.name });
        sendSuccess(res, { token, user: profile }, 'Login successful');
        return;
      }
    }

    sendError(res, 'Invalid email or password', 401);
  } catch (err: any) {
    sendError(res, err?.message || 'Login failed', 500);
  }
};

// POST /api/auth/profile — sync profile metadata WITHOUT allowing role elevation
export const syncProfile = async (req: Request, res: Response) => {
  try {
    const { name, phone } = req.body;
    const userId = req.user!.id;
    const userEmail = req.user!.email;
    const currentRole = req.user!.role;

    if (isSupabaseReady()) {
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .upsert({
          id: userId,
          email: userEmail,
          name,
          phone,
          role: currentRole, // Never accept role from request body
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (!error && data) {
        sendSuccess(res, sanitizeUser(data), 'Profile synced successfully');
        return;
      }
    }

    const updated = userStore.update(userId, { name, phone });
    sendSuccess(res, sanitizeUser(updated || { id: userId, email: userEmail, name, phone, role: currentRole }), 'Profile synced successfully');
  } catch {
    sendError(res, 'Failed to sync profile', 500);
  }
};

// GET /api/auth/me — get current authenticated user profile
export const getMe = async (req: Request, res: Response) => {
  try {
    if (req.user!.id === 'admin_master_001') {
      sendSuccess(res, {
        id: 'admin_master_001',
        email: CANONICAL_ADMIN_EMAIL,
        name: 'Ambition Master Admin',
        role: 'admin',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      return;
    }

    if (isSupabaseReady()) {
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', req.user!.id)
        .single();

      if (!error && data) {
        sendSuccess(res, sanitizeUser(data));
        return;
      }
    }

    const localUser = userStore.getById(req.user!.id);
    if (localUser) {
      sendSuccess(res, sanitizeUser(localUser));
      return;
    }

    sendSuccess(res, sanitizeUser({
      id: req.user!.id,
      email: req.user!.email,
      name: req.user!.name || req.user!.email.split('@')[0],
      role: req.user!.role,
      is_active: true,
    }));
  } catch {
    sendError(res, 'Failed to fetch profile', 500);
  }
};

// PUT /api/auth/profile — update profile metadata ONLY (role cannot be modified here)
export const updateProfile = async (req: Request, res: Response) => {
  try {
    const { name, phone, education, bio, avatar_url } = req.body;

    if (isSupabaseReady()) {
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .update({ name, phone, education, bio, avatar_url, updated_at: new Date().toISOString() })
        .eq('id', req.user!.id)
        .select()
        .single();

      if (!error && data) {
        sendSuccess(res, sanitizeUser(data), 'Profile updated successfully');
        return;
      }
    }

    const updated = userStore.update(req.user!.id, { name, phone, education, bio, avatar_url });
    sendSuccess(res, sanitizeUser(updated || {
      id: req.user!.id,
      email: req.user!.email,
      name: name || req.user!.name,
      role: req.user!.role,
      phone, education, bio, avatar_url,
      is_active: true,
    }), 'Profile updated');
  } catch {
    sendError(res, 'Failed to update profile', 500);
  }
};
