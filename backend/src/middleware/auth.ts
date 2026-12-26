import { Request, Response, NextFunction } from 'express';
import { supabaseAdmin } from '../config/supabase';
import { AuthUser } from '../types';
import { verifyToken } from '../utils/jwt';

const CANONICAL_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'ambitionacademy00@gmail.com').trim().toLowerCase();

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const resolveRole = (email: string, claimedRole?: string, userId?: string): 'student' | 'instructor' | 'admin' => {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (cleanEmail === CANONICAL_ADMIN_EMAIL || userId === 'admin_master_001') {
    return 'admin';
  }
  if (claimedRole === 'admin') return 'admin';
  if (claimedRole === 'instructor') return 'instructor';
  return 'student';
};

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ success: false, error: 'Missing or invalid authorization header' });
      return;
    }

    const token = authHeader.split(' ')[1];

    // 1. Verify signed backend JWT strictly
    const decodedJwt = verifyToken(token);
    if (decodedJwt && decodedJwt.sub) {
      const email = (decodedJwt.email || '').trim().toLowerCase();
      req.user = {
        id: decodedJwt.sub,
        email,
        role: resolveRole(email, decodedJwt.role, decodedJwt.sub),
        name: decodedJwt.name,
      };
      return next();
    }

    // 2. Verify Supabase token if configured
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase')) {
      const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
      if (!error && user) {
        const email = (user.email || '').trim().toLowerCase();
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('id, email, name, role, is_active')
          .eq('id', user.id)
          .single();

        if (profile && profile.is_active === false) {
          res.status(403).json({ success: false, error: 'Account has been deactivated by administrator.' });
          return;
        }

        req.user = {
          id: user.id,
          email,
          role: resolveRole(email, profile?.role, user.id),
          name: profile?.name || user.user_metadata?.name || email.split('@')[0],
        };
        return next();
      }
    }

    res.status(401).json({ success: false, error: 'Invalid or expired authentication token' });
  } catch {
    res.status(500).json({ success: false, error: 'Authentication error' });
  }
};

export const optionalAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    const decodedJwt = verifyToken(token);
    if (decodedJwt && decodedJwt.sub) {
      const email = (decodedJwt.email || '').trim().toLowerCase();
      req.user = {
        id: decodedJwt.sub,
        email,
        role: resolveRole(email, decodedJwt.role, decodedJwt.sub),
        name: decodedJwt.name,
      };
      return next();
    }

    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase')) {
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      if (user) {
        const email = (user.email || '').trim().toLowerCase();
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('id, email, name, role, is_active')
          .eq('id', user.id)
          .single();

        req.user = {
          id: user.id,
          email,
          role: resolveRole(email, profile?.role, user.id),
          name: profile?.name || user.user_metadata?.name || email.split('@')[0],
        };
      }
    }

    next();
  } catch {
    next();
  }
};
