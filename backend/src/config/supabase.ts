import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const rawUrl = process.env.SUPABASE_URL || '';
const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export const isSupabaseConfigured = () =>
  Boolean(rawUrl) &&
  Boolean(rawServiceKey) &&
  rawUrl.startsWith('http') &&
  !rawUrl.includes('your-project') &&
  !rawServiceKey.includes('your-supabase');

if (!isSupabaseConfigured()) {
  console.warn('ℹ️  Running in Local Persistent JSON Store mode (Supabase env vars not set).');
}

// Admin client — NEVER expose this to the frontend
export const supabaseAdmin = createClient(
  isSupabaseConfigured() ? rawUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured() ? rawServiceKey : 'placeholder-service-role-key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);
