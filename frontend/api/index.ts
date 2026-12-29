import type { VercelRequest, VercelResponse } from '@vercel/node';
import jwt from 'jsonwebtoken';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import fs from 'fs';

const TMP_STORE_FILE = '/tmp/ambition_academy_store.json';

const JWT_SECRET = process.env.JWT_SECRET || 'ambition-academy-super-secret-jwt-key-2026';
const CANONICAL_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'ambitionacademy00@gmail.com').trim().toLowerCase();
const CANONICAL_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'AmbitionAcademy@00';
const DEFAULT_DRIVE_FOLDER_ID = process.env.GOOGLE_DRIVE_FOLDER_ID || '1Akh9KQk__3RSzBIGB8zL9u5P2bOBM43I';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const isSupabaseReady = () =>
  Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY && SUPABASE_URL.startsWith('http') && !SUPABASE_SERVICE_KEY.includes('your-supabase'));

const supabase = isSupabaseReady() ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY) : null;

// ─── ZERO FAKE DATA CLEAN STORES (persisted in Supabase when configured, /tmp fallback on warm containers) ───
const g = globalThis as any;
const defaultStore = () => ({
  users: new Map<string, any>(),
  batches: [] as any[],
  enrollments: [] as any[],
  classes: [] as any[],
  lectures: [] as any[],
  subjects: [] as any[],
  notes: [] as any[],
  dpps: [] as any[],
  doubts: [] as any[],
  announcements: [] as any[],
  gallery: [] as any[],
  chat: {} as Record<string, any[]>,
  polls: {} as Record<string, any[]>,
  hands: {} as Record<string, any[]>,
  settings: {
    academy_name: 'Ambition Academy',
    tagline: 'Learn. Achieve. Go Beyond.',
    google_drive_folder_id: DEFAULT_DRIVE_FOLDER_ID,
    google_drive_folder_url: `https://drive.google.com/drive/folders/${DEFAULT_DRIVE_FOLDER_ID}?usp=sharing`,
    auto_publish_recording: true,
    default_live_platform: 'jitsi',
    default_stream_quality: '1080p',
    jitsi_domain: 'meet.jit.si',
    strict_role_isolation: true,
    updated_at: new Date().toISOString(),
  },
});

if (!g.__ambitionStore) {
  const s = defaultStore();
  try {
    if (fs.existsSync(TMP_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_STORE_FILE, 'utf-8'));
      if (Array.isArray(parsed.users)) s.users = new Map(parsed.users);
      for (const k of ['batches', 'enrollments', 'classes', 'lectures', 'subjects', 'notes', 'dpps', 'doubts', 'announcements', 'gallery'] as const) {
        if (Array.isArray(parsed[k])) (s as any)[k] = parsed[k];
      }
      if (parsed.settings && typeof parsed.settings === 'object') s.settings = { ...s.settings, ...parsed.settings };
      if (parsed.chat && typeof parsed.chat === 'object') s.chat = parsed.chat;
      if (parsed.polls && typeof parsed.polls === 'object') s.polls = parsed.polls;
      if (parsed.hands && typeof parsed.hands === 'object') s.hands = parsed.hands;
    }
  } catch {}
  g.__ambitionStore = s;
}
const store = g.__ambitionStore;

function persistStore() {
  try {
    const payload = {
      ...store,
      users: Array.from(store.users.entries()),
    };
    fs.writeFileSync(TMP_STORE_FILE, JSON.stringify(payload), 'utf-8');
  } catch {}
}

const getStorageMode = () => (supabase ? 'supabase' : 'ephemeral_memory');

// ─── DRIVE HELPERS ──────────────────────────────────────────────────────────
const extractDriveFileId = (url: string): string | null => {
  if (!url) return null;
  for (const p of [
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
    /drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/,
    /docs\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
  ]) {
    const m = url.trim().match(p);
    if (m?.[1]) return m[1];
  }
  return null;
};

const toDrivePreviewUrl = (urlOrId: string): string => {
  const id = extractDriveFileId(urlOrId) || (/^[a-zA-Z0-9_-]{18,}$/.test(urlOrId.trim()) ? urlOrId.trim() : null);
  return id ? `https://drive.google.com/file/d/${id}/preview` : urlOrId;
};

const toDriveViewUrl = (urlOrId: string): string => {
  const id = extractDriveFileId(urlOrId) || (/^[a-zA-Z0-9_-]{18,}$/.test(urlOrId.trim()) ? urlOrId.trim() : null);
  return id ? `https://drive.google.com/file/d/${id}/view?usp=sharing` : urlOrId;
};

const getDriveAuthStatus = () => {
  const hasOAuth = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN);
  const hasSA = Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || store.settings.google_drive_folder_id || DEFAULT_DRIVE_FOLDER_ID;
  return {
    configured: hasOAuth || hasSA,
    mode: hasOAuth ? 'oauth2' : hasSA ? 'service_account' : 'manual_link',
    folder_id: folderId,
    folder_url: `https://drive.google.com/drive/folders/${folderId}?usp=sharing`,
  };
};

const base64Url = (input: string | Buffer) =>
  Buffer.from(input).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

async function getDriveAccessToken(): Promise<string> {
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN) {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
        grant_type: 'refresh_token',
      }),
    });
    const d: any = await r.json();
    if (!r.ok || !d.access_token) throw new Error(d.error_description || 'Google OAuth refresh failed');
    return d.access_token;
  }
  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    const creds = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = base64Url(JSON.stringify({
      iss: creds.client_email,
      scope: 'https://www.googleapis.com/auth/drive.file',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    }));
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${header}.${payload}`);
    const assertion = `${header}.${payload}.${base64Url(signer.sign(creds.private_key))}`;
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    });
    const d: any = await r.json();
    if (!r.ok || !d.access_token) throw new Error(d.error_description || 'Service account token failed');
    return d.access_token;
  }
  throw new Error('Google Drive API credentials not configured.');
}

async function uploadBufferToDrive(fileName: string, mimeType: string, buffer: Buffer, folderId: string) {
  const accessToken = await getDriveAccessToken();
  const initRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': mimeType,
      'X-Upload-Content-Length': String(buffer.length),
    },
    body: JSON.stringify({ name: fileName, parents: [folderId], mimeType }),
  });
  const uploadUrl = initRes.headers.get('location');
  if (!initRes.ok || !uploadUrl) throw new Error('Failed to start Google Drive resumable upload');
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType, 'Content-Length': String(buffer.length) },
    body: new Uint8Array(buffer),
  });
  const fileData: any = await putRes.json();
  if (!putRes.ok || !fileData.id) throw new Error(fileData.error?.message || 'Drive upload failed');
  await fetch(`https://www.googleapis.com/drive/v3/files/${fileData.id}/permissions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  }).catch(() => {});
  return {
    fileId: fileData.id,
    name: fileData.name || fileName,
    previewUrl: `https://drive.google.com/file/d/${fileData.id}/preview`,
    viewUrl: fileData.webViewLink || `https://drive.google.com/file/d/${fileData.id}/view?usp=sharing`,
  };
}

// ─── AUTH HELPERS (STRICT ROLE ISOLATION) ───────────────────────────────────
function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`ambition_salt_${password}`).digest('hex');
}

function generateToken(user: { id: string; email: string; role: string; name: string }) {
  return jwt.sign({ sub: user.id, id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '30d' });
}

function verifyReqUser(req: VercelRequest) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    const email = String(decoded.email || '').trim().toLowerCase();
    const role = email === CANONICAL_ADMIN_EMAIL || decoded.sub === 'admin_master_001'
      ? 'admin'
      : decoded.role === 'admin'
      ? 'admin'
      : decoded.role === 'instructor'
      ? 'instructor'
      : 'student';
    return {
      id: String(decoded.sub || decoded.id),
      email,
      role,
      name: String(decoded.name || email.split('@')[0]),
    };
  } catch {
    return null;
  }
}

function setCors(req: VercelRequest, res: VercelResponse) {
  const origin = req.headers.origin;
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
}

// ─── MAIN HANDLER ───────────────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  setCors(req, res);
  if (req.method === 'OPTIONS') return res.status(200).end();

  const rawUrl = (req.url || '').split('?')[0];
  let route = rawUrl.replace(/^\/api\/?/, '').replace(/^\/+/, '');
  if (!route) {
    if (typeof req.query.path === 'string') route = req.query.path;
    else if (Array.isArray(req.query.path)) route = req.query.path.join('/');
  }
  route = route.replace(/^\/api\/?/, '').replace(/^\/+/, '');
  const parts = route.split('/').filter(Boolean);

  // ─── HEALTH ─────────────────────────────────────────────────────────────
  if (route === 'health') {
    return res.json({ success: true, status: 'Ambition Academy API running on Vercel', supabase: Boolean(supabase), storage_mode: getStorageMode(), timestamp: new Date().toISOString() });
  }

  // ─── AUTH: LOGOUT (NEVER removes user data from store) ──────────────────
  if (route === 'auth/logout' && req.method === 'POST') {
    return res.json({ success: true, message: 'Signed out successfully' });
  }

  // ─── AUTH: REGISTER (ALWAYS STUDENT) ────────────────────────────────────
  if (route === 'auth/register' && req.method === 'POST') {
    const { email, password, name = '' } = req.body || {};
    if (!email || !password) return res.status(400).json({ success: false, error: 'Email and password are required' });
    const cleanEmail = String(email).trim().toLowerCase();
    if (cleanEmail === CANONICAL_ADMIN_EMAIL) return res.status(403).json({ success: false, error: 'Reserved administrator email.' });
    if (String(password).length < 6) return res.status(400).json({ success: false, error: 'Password must be at least 6 characters' });
    const cleanName = String(name).trim() || cleanEmail.split('@')[0];

    if (supabase) {
      try {
        const { data, error } = await supabase.auth.admin.createUser({ email: cleanEmail, password, email_confirm: true, user_metadata: { name: cleanName } });
        if (!error && data?.user) {
          const now = new Date().toISOString();
          const profile = { id: data.user.id, email: cleanEmail, name: cleanName, role: 'student', is_active: true, created_at: now, updated_at: now };
          await supabase.from('profiles').upsert(profile);
          store.users.set(profile.id, { ...profile, passwordHash: '', last_login_at: now, login_count: 1 });
          persistStore();
          return res.status(201).json({ success: true, data: { token: generateToken(profile), user: profile }, message: 'Registration successful' });
        }
      } catch {}
    }

    if (Array.from(store.users.values()).some((u: any) => u.email === cleanEmail)) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists' });
    }
    const now = new Date().toISOString();
    const record = { id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, email: cleanEmail, name: cleanName, passwordHash: hashPassword(String(password)), role: 'student', is_active: true, last_login_at: now, login_count: 1, created_at: now, updated_at: now };
    store.users.set(record.id, record);
    persistStore();
    const { passwordHash: _, ...profile } = record;
    return res.status(201).json({ success: true, data: { token: generateToken(profile), user: profile }, message: 'Registration successful' });
  }

  // ─── AUTH: LOGIN (STRICT — NO WILDCARD ADMIN, NO AUTO-PROVISIONING) ─────
  if (route === 'auth/login' && req.method === 'POST') {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ success: false, error: 'Email and password are required' });
    const cleanEmail = String(email).trim().toLowerCase();

    if (cleanEmail === CANONICAL_ADMIN_EMAIL) {
      if (password !== CANONICAL_ADMIN_PASSWORD) return res.status(401).json({ success: false, error: 'Invalid administrator credentials' });
      const adminProfile = { id: 'admin_master_001', email: CANONICAL_ADMIN_EMAIL, name: 'Ambition Master Admin', role: 'admin', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      return res.json({ success: true, data: { token: generateToken(adminProfile), user: adminProfile }, message: 'Admin login successful' });
    }

    if (supabase) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (!error && data?.user) {
          const { data: p } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
          if (p && p.is_active === false) return res.status(403).json({ success: false, error: 'Account deactivated' });
          const now = new Date().toISOString();
          const profile = p || { id: data.user.id, email: cleanEmail, name: data.user.user_metadata?.name || cleanEmail.split('@')[0], role: 'student', is_active: true, created_at: now, updated_at: now };
          try { await supabase.from('profiles').update({ updated_at: now }).eq('id', profile.id); } catch {}
          store.users.set(profile.id, { ...profile, passwordHash: '', last_login_at: now, login_count: ((store.users.get(profile.id)?.login_count) || 0) + 1 });
          persistStore();
          return res.json({ success: true, data: { token: generateToken(profile), user: profile }, message: 'Login successful' });
        }
      } catch {}
    }

    const found: any = Array.from(store.users.values()).find((u: any) => u.email === cleanEmail && u.passwordHash === hashPassword(String(password)));
    if (found) {
      if (!found.is_active) return res.status(403).json({ success: false, error: 'Account deactivated' });
      found.last_login_at = new Date().toISOString();
      found.login_count = (found.login_count || 0) + 1;
      found.updated_at = found.last_login_at;
      persistStore();
      const { passwordHash: _, ...profile } = found;
      return res.json({ success: true, data: { token: generateToken(profile), user: profile }, message: 'Login successful' });
    }

    return res.status(401).json({ success: false, error: 'Invalid email or password' });
  }

  // ─── AUTH: ME & PROFILE ──────────────────────────────────────────────────
  if (route === 'auth/me' && req.method === 'GET') {
    const user = verifyReqUser(req);
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    if (user.id === 'admin_master_001') {
      return res.json({ success: true, data: { id: 'admin_master_001', email: CANONICAL_ADMIN_EMAIL, name: 'Ambition Master Admin', role: 'admin', is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } });
    }
    if (supabase) {
      try {
        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        if (data) return res.json({ success: true, data });
      } catch {}
    }
    const local = store.users.get(user.id);
    if (local) {
      const { passwordHash: _, ...profile } = local;
      return res.json({ success: true, data: profile });
    }
    return res.json({ success: true, data: { ...user, is_active: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } });
  }

  if (route === 'auth/profile' && req.method === 'PUT') {
    const user = verifyReqUser(req);
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    const { name, phone, education, bio, avatar_url } = req.body || {};
    const updates = { name: name || user.name, phone, education, bio, avatar_url, updated_at: new Date().toISOString() };
    const local = store.users.get(user.id);
    if (local) {
      store.users.set(user.id, { ...local, ...updates });
      persistStore();
    }
    if (supabase) {
      try { await supabase.from('profiles').update(updates).eq('id', user.id); } catch {}
    }
    return res.json({ success: true, data: { ...user, ...updates, is_active: true } });
  }

  // ─── PUBLIC CONTENT (NO 403 FOR STUDENTS!) ───────────────────────────────
  if (route === 'content/study-materials' && req.method === 'GET') {
    return res.json({ success: true, data: store.notes });
  }
  if (route === 'content/lectures' && req.method === 'GET') {
    return res.json({ success: true, data: store.lectures });
  }
  if (route.startsWith('content/lectures/') && req.method === 'GET') {
    const lec = store.lectures.find((l: any) => l.id === parts[2]);
    if (!lec) return res.status(404).json({ success: false, error: 'Lecture not found' });
    return res.json({ success: true, data: lec });
  }
  if (route === 'content/subjects' && req.method === 'GET') {
    return res.json({ success: true, data: store.subjects });
  }
  if (route === 'content/dpps' && req.method === 'GET') {
    return res.json({ success: true, data: store.dpps });
  }
  if (route === 'content/announcements' && req.method === 'GET') {
    return res.json({ success: true, data: store.announcements });
  }
  if (route === 'content/settings/public' && req.method === 'GET') {
    return res.json({ success: true, data: { academy_name: store.settings.academy_name, tagline: store.settings.tagline, default_live_platform: store.settings.default_live_platform, default_stream_quality: store.settings.default_stream_quality, strict_role_isolation: true } });
  }

  // ─── BATCHES & ENROLLMENTS (REAL, ZERO FAKE) ─────────────────────────────
  if (route === 'batches' && req.method === 'GET') {
    let list = [...store.batches];
    if (supabase) {
      try {
        const { data } = await supabase.from('batches').select('*, categories(name)').order('created_at', { ascending: false });
        if (data && data.length > 0) list = data;
      } catch {}
    }
    return res.json({ success: true, data: list, pagination: { page: 1, limit: 50, total: list.length, totalPages: 1 } });
  }
  if (parts[0] === 'batches' && parts[2] === 'enroll-check' && req.method === 'GET') {
    const user = verifyReqUser(req);
    if (!user) return res.json({ success: true, data: { enrolled: false, enrollment: null } });
    const enr = store.enrollments.find((e: any) => e.student_id === user.id && e.batch_id === parts[1]);
    return res.json({ success: true, data: { enrolled: Boolean(enr), enrollment: enr || null } });
  }
  if (parts[0] === 'batches' && parts[1] && req.method === 'GET') {
    let found = store.batches.find((b: any) => b.slug === parts[1] || b.id === parts[1]);
    if (!found && supabase) {
      try {
        const { data } = await supabase.from('batches').select('*, categories(name)').or(`slug.eq.${parts[1]},id.eq.${parts[1]}`).single();
        if (data) found = data;
      } catch {}
    }
    if (!found) return res.status(404).json({ success: false, error: 'Batch not found' });
    return res.json({ success: true, data: found });
  }

  if (route === 'enrollments/me' && req.method === 'GET') {
    const user = verifyReqUser(req);
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    return res.json({ success: true, data: store.enrollments.filter((e: any) => e.student_id === user.id) });
  }
  if (route === 'enrollments' && req.method === 'POST') {
    const user = verifyReqUser(req);
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    const { batch_id, payment_confirmed } = req.body || {};
    const batch = store.batches.find((b: any) => b.id === batch_id || b.slug === batch_id);
    if (!batch) return res.status(404).json({ success: false, error: 'Batch not found' });
    const isFree = Number(batch.price) === 0;
    if (!isFree && !payment_confirmed) {
      return res.json({ success: true, data: { requires_payment: true, amount: batch.price, batch_id: batch.id, batch_title: batch.title } });
    }
    const enr = { id: `enr_${Date.now()}`, student_id: user.id, batch_id: batch.id, status: 'active', payment_status: isFree ? 'free' : 'paid', amount_paid: isFree ? 0 : Number(batch.price), enrolled_at: new Date().toISOString(), batch, batches: batch };
    store.enrollments.unshift(enr);
    batch.enrolled_count = (batch.enrolled_count || 0) + 1;
    persistStore();
    return res.status(201).json({ success: true, data: { enrollment: enr, requires_payment: false }, message: 'Enrolled!' });
  }

  // ─── LIVE CLASSES, CHAT, POLLS & RAISE HAND ──────────────────────────────
  if (route === 'classes' && req.method === 'GET') {
    return res.json({ success: true, data: store.classes, pagination: { page: 1, limit: 50, total: store.classes.length, totalPages: 1 } });
  }
  if (parts[0] === 'classes' && parts[1] && !parts[2] && req.method === 'GET') {
    const cls = store.classes.find((c: any) => c.id === parts[1]);
    if (!cls) return res.status(404).json({ success: false, error: 'Class not found' });
    return res.json({ success: true, data: cls });
  }
  if (parts[0] === 'classes' && parts[2] === 'chat') {
    const cid = parts[1];
    if (!store.chat[cid]) store.chat[cid] = [];
    if (req.method === 'GET') return res.json({ success: true, data: store.chat[cid].slice(-120) });
    if (req.method === 'POST') {
      const user = verifyReqUser(req);
      if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
      const text = String(req.body?.text || '').trim();
      if (!text) return res.status(400).json({ success: false, error: 'Empty message' });
      const msg = { id: `msg_${Date.now()}`, class_id: cid, user_id: user.id, user_name: user.name, role: user.role, text: text.slice(0, 600), created_at: new Date().toISOString() };
      store.chat[cid].push(msg);
      persistStore();
      return res.status(201).json({ success: true, data: msg });
    }
  }
  if (parts[0] === 'classes' && parts[2] === 'polls') {
    const cid = parts[1];
    if (!store.polls[cid]) store.polls[cid] = [];
    if (req.method === 'GET') return res.json({ success: true, data: store.polls[cid] });
    if (req.method === 'POST' && !parts[3]) {
      const user = verifyReqUser(req);
      if (!user || user.role !== 'admin') return res.status(403).json({ success: false, error: 'Admin only' });
      const { question, options, correct_option } = req.body || {};
      store.polls[cid].forEach((p: any) => { p.is_active = false; });
      const poll = { id: `poll_${Date.now()}`, class_id: cid, question, options: (['A', 'B', 'C', 'D'] as const).map(l => ({ label: l, text: options?.[l] || `Option ${l}`, votes: 0 })), correct_option, voters: {}, is_active: true, created_at: new Date().toISOString() };
      store.polls[cid].unshift(poll);
      persistStore();
      return res.status(201).json({ success: true, data: poll });
    }
    if (req.method === 'POST' && parts[4] === 'vote') {
      const user = verifyReqUser(req);
      if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
      const poll = store.polls[cid].find((p: any) => p.id === parts[3]);
      if (!poll || !poll.is_active) return res.status(404).json({ success: false, error: 'Poll closed' });
      const choice = String(req.body?.choice || '').toUpperCase();
      const prev = poll.voters[user.id];
      if (prev && prev !== choice) {
        const po = poll.options.find((o: any) => o.label === prev);
        if (po && po.votes > 0) po.votes--;
      }
      if (prev !== choice) {
        poll.voters[user.id] = choice;
        const opt = poll.options.find((o: any) => o.label === choice);
        if (opt) opt.votes++;
      }
      return res.json({ success: true, data: poll });
    }
    if (req.method === 'POST' && parts[4] === 'close') {
      const user = verifyReqUser(req);
      if (!user || user.role !== 'admin') return res.status(403).json({ success: false, error: 'Admin only' });
      const poll = store.polls[cid].find((p: any) => p.id === parts[3]);
      if (poll) poll.is_active = false;
      return res.json({ success: true, data: poll });
    }
  }
  if (parts[0] === 'classes' && parts[2] === 'hands') {
    const cid = parts[1];
    if (!store.hands[cid]) store.hands[cid] = [];
    if (req.method === 'GET') return res.json({ success: true, data: store.hands[cid] });
    if (req.method === 'POST' && parts[3] === 'toggle') {
      const user = verifyReqUser(req);
      if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
      const idx = store.hands[cid].findIndex((h: any) => h.user_id === user.id);
      if (idx !== -1) { store.hands[cid].splice(idx, 1); return res.json({ success: true, data: { raised: false, hands: store.hands[cid] } }); }
      store.hands[cid].push({ user_id: user.id, user_name: user.name, note: req.body?.note, raised_at: new Date().toISOString() });
      return res.json({ success: true, data: { raised: true, hands: store.hands[cid] } });
    }
    if (req.method === 'POST' && parts[4] === 'dismiss') {
      const user = verifyReqUser(req);
      if (!user || user.role !== 'admin') return res.status(403).json({ success: false, error: 'Admin only' });
      store.hands[cid] = store.hands[cid].filter((h: any) => h.user_id !== parts[3]);
      return res.json({ success: true, data: store.hands[cid] });
    }
  }

  // ─── GALLERY, DOUBTS, NOTIFICATIONS, TESTS, PROGRESS ─────────────────────
  if (route === 'gallery' && req.method === 'GET') return res.json({ success: true, data: store.gallery });
  if (route === 'doubts' && req.method === 'GET') {
    const user = verifyReqUser(req);
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    const list = user.role === 'admin' ? store.doubts : store.doubts.filter((d: any) => d.student_id === user.id);
    return res.json({ success: true, data: list });
  }
  if (route === 'doubts' && req.method === 'POST') {
    const user = verifyReqUser(req);
    if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    const now = new Date().toISOString();
    const d = { id: `dbt_${Date.now()}`, student_id: user.id, student_name: user.name, student_email: user.email, title: req.body?.title, description: req.body?.description, subject_name: req.body?.subject_name || 'General', batch_name: req.body?.batch_name || 'General', status: 'pending', answers: [], created_at: now, updated_at: now };
    store.doubts.unshift(d);
    persistStore();
    return res.status(201).json({ success: true, data: d });
  }
  if (route === 'notifications/announcements' && req.method === 'GET') return res.json({ success: true, data: store.announcements });
  if (route.startsWith('notifications') && req.method === 'GET') return res.json({ success: true, data: { notifications: [], unread_count: 0 } });
  if (route.startsWith('progress') && req.method === 'GET') return res.json({ success: true, data: { completed_lectures: 0, total_lectures: 0, progress_percent: 0 } });
  if (route === 'tests' && req.method === 'GET') return res.json({ success: true, data: store.dpps });

  // ─── ADMIN & DRIVE STRICT GATE ───────────────────────────────────────────
  if (parts[0] === 'admin' || parts[0] === 'drive') {
    const user = verifyReqUser(req);
    if (!user) return res.status(401).json({ success: false, error: 'Authentication required.' });
    if (user.role !== 'admin') return res.status(403).json({ success: false, error: 'Access denied. Strict role isolation: Admin only.' });

    // DRIVE ROUTES
    if (route === 'drive/config' && req.method === 'GET') return res.json({ success: true, data: getDriveAuthStatus() });
    if (route === 'drive/link-recording' && req.method === 'POST') {
      const { drive_url, class_id, title, subject_name = 'General', batch_name = 'All Batches', duration_minutes = 60, publish_lecture = true } = req.body || {};
      if (!drive_url) return res.status(400).json({ success: false, error: 'drive_url required' });
      const fileId = extractDriveFileId(drive_url);
      const previewUrl = toDrivePreviewUrl(drive_url);
      const viewUrl = toDriveViewUrl(drive_url);
      let updatedClass = null;
      if (class_id) {
        updatedClass = store.classes.find((c: any) => c.id === class_id);
        if (updatedClass) {
          updatedClass.recording_url = previewUrl;
          updatedClass.drive_file_id = fileId || undefined;
          updatedClass.drive_view_url = viewUrl;
          updatedClass.status = 'completed';
        }
      }
      let lecture = null;
      if (publish_lecture) {
        lecture = { id: `lec_${Date.now()}`, title: title || updatedClass?.title || 'Recorded Live Class', video_url: previewUrl, drive_file_id: fileId || undefined, subject_name, batch_name, duration_minutes: Number(duration_minutes) || 60, instructor_name: user.name, is_drive_recording: Boolean(fileId), created_at: new Date().toISOString() };
        store.lectures.unshift(lecture);
      }
      persistStore();
      return res.status(201).json({ success: true, data: { file_id: fileId, preview_url: previewUrl, view_url: viewUrl, updated_class: updatedClass, lecture } });
    }
    if (route === 'drive/upload-recording' && req.method === 'POST') {
      const status = getDriveAuthStatus();
      if (!status.configured) {
        return res.status(424).json({ success: false, code: 'DRIVE_API_NOT_CONFIGURED', error: 'Google Drive API credentials not configured yet on server.', folder_url: status.folder_url, folder_id: status.folder_id });
      }
      try {
        const { fileName, mimeType = 'video/webm', dataBase64, classId, title, subjectName = 'General', batchName = 'All Batches', durationMinutes = 60 } = req.body || {};
        const cleanB64 = String(dataBase64 || '').includes(',') ? String(dataBase64).split(',')[1] : String(dataBase64 || '');
        const uploaded = await uploadBufferToDrive(fileName || `Ambition-${Date.now()}.webm`, mimeType, Buffer.from(cleanB64, 'base64'), status.folder_id);
        if (classId) {
          const cls = store.classes.find((c: any) => c.id === classId);
          if (cls) { cls.recording_url = uploaded.previewUrl; cls.drive_file_id = uploaded.fileId; cls.drive_view_url = uploaded.viewUrl; cls.status = 'completed'; }
        }
        const lecture = { id: `lec_${Date.now()}`, title: title || uploaded.name, video_url: uploaded.previewUrl, drive_file_id: uploaded.fileId, subject_name: subjectName, batch_name: batchName, duration_minutes: Number(durationMinutes) || 60, instructor_name: user.name, is_drive_recording: true, created_at: new Date().toISOString() };
        store.lectures.unshift(lecture);
        return res.status(201).json({ success: true, data: { ...uploaded, folder_url: status.folder_url, lecture } });
      } catch (e: any) {
        return res.status(500).json({ success: false, error: e?.message || 'Drive upload failed' });
      }
    }

    // ADMIN DASHBOARD (REAL ZERO STATS, merges Supabase + local /tmp store)
    if (route === 'admin/dashboard') {
      let dbUsers: any[] = [];
      if (supabase) {
        try {
          const { data } = await supabase.from('profiles').select('*').eq('role', 'student').order('created_at', { ascending: false });
          if (data) dbUsers = data;
        } catch {}
      }
      const localStudents = Array.from(store.users.values()).filter((u: any) => u.role === 'student').map(({ passwordHash: _, ...r }: any) => r);
      const dbEmails = new Set(dbUsers.map((u: any) => (u.email || '').toLowerCase()));
      const students = [...dbUsers, ...localStudents.filter((u: any) => !dbEmails.has((u.email || '').toLowerCase()))]
        .sort((a: any, b: any) => new Date(b.last_login_at || b.updated_at || b.created_at).getTime() - new Date(a.last_login_at || a.updated_at || a.created_at).getTime());
      const revenue = store.enrollments.filter((e: any) => e.payment_status === 'paid').reduce((s: number, e: any) => s + (e.amount_paid || 0), 0);
      return res.json({
        success: true,
        data: {
          stats: {
            total_students: students.length,
            total_batches: store.batches.length,
            total_lectures: store.lectures.length,
            total_enrollments: store.enrollments.length,
            live_classes: store.classes.filter((c: any) => c.status === 'live').length,
            total_revenue: revenue,
            pending_doubts: store.doubts.filter((d: any) => d.status === 'pending').length,
            total_notes: store.notes.length,
            total_dpps: store.dpps.length,
            ai_tests_total: 0,
          },
          recent_students: students.slice(0, 6),
          upcoming_classes: store.classes.filter((c: any) => c.status === 'live' || c.status === 'scheduled').slice(0, 6),
          recent_recordings: store.lectures.slice(0, 4),
          drive_status: getDriveAuthStatus(),
          storage_mode: getStorageMode(),
        },
      });
    }

    // ADMIN USERS (merges Supabase profiles + active logins, newest login first, filterable)
    if (route === 'admin/users' && req.method === 'GET') {
      let dbList: any[] = [];
      if (supabase) {
        try {
          const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
          if (data) dbList = data;
        } catch {}
      }
      const localList = Array.from(store.users.values()).map(({ passwordHash: _, ...r }: any) => r);
      const dbEmails = new Set(dbList.map((u: any) => (u.email || '').toLowerCase()));
      let list = [...dbList, ...localList.filter((u: any) => !dbEmails.has((u.email || '').toLowerCase()))]
        .sort((a: any, b: any) => new Date(b.last_login_at || b.updated_at || b.created_at).getTime() - new Date(a.last_login_at || a.updated_at || a.created_at).getTime());
      const roleQ = typeof req.query.role === 'string' ? req.query.role.trim().toLowerCase() : '';
      const searchQ = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      if (roleQ) list = list.filter((u: any) => (u.role || '').toLowerCase() === roleQ);
      if (searchQ) list = list.filter((u: any) => (u.name || '').toLowerCase().includes(searchQ) || (u.email || '').toLowerCase().includes(searchQ));
      return res.json({ success: true, data: list, storage_mode: getStorageMode(), pagination: { page: 1, limit: 50, total: list.length, totalPages: 1 } });
    }
    if (parts[1] === 'users' && parts[2] && req.method === 'PUT') {
      const targetId = parts[2];
      if (targetId === 'admin_master_001') {
        return res.status(403).json({ success: false, error: 'Cannot modify Master Admin account' });
      }
      const { role, is_active } = req.body || {};
      const existing = store.users.get(targetId);
      let updated: any = null;
      if (existing) {
        if (role !== undefined) existing.role = role;
        if (is_active !== undefined) existing.is_active = is_active;
        existing.updated_at = new Date().toISOString();
        const { passwordHash: _, ...safe } = existing;
        updated = safe;
        persistStore();
      }
      if (supabase) {
        try {
          const patch: any = { updated_at: new Date().toISOString() };
          if (role !== undefined) patch.role = role;
          if (is_active !== undefined) patch.is_active = is_active;
          const { data } = await supabase.from('profiles').update(patch).eq('id', targetId).select().single();
          if (data) updated = data;
        } catch {}
      }
      return res.json({ success: true, data: updated || { id: targetId, role, is_active } });
    }
    if (parts[1] === 'users' && parts[2] && req.method === 'DELETE') {
      const targetId = parts[2];
      if (targetId === 'admin_master_001') {
        return res.status(403).json({ success: false, error: 'Cannot delete Master Admin account' });
      }
      store.users.delete(targetId);
      persistStore();
      if (supabase) {
        try { await supabase.from('profiles').delete().eq('id', targetId); } catch {}
      }
      return res.json({ success: true });
    }
    if (parts[1] === 'students' && parts[2] && req.method === 'GET') {
      const sid = parts[2];
      let profile: any = null;
      const local = store.users.get(sid);
      if (local) {
        const { passwordHash: _, ...safe } = local;
        profile = safe;
      }
      if (supabase) {
        try {
          const { data } = await supabase.from('profiles').select('*').eq('id', sid).single();
          if (data) profile = data;
        } catch {}
      }
      const enrollments = store.enrollments.filter((e: any) => e.student_id === sid);
      const purchases = enrollments.filter((e: any) => e.payment_status === 'paid');
      const total_paid = purchases.reduce((s: number, e: any) => s + (e.amount_paid || 0), 0);
      return res.json({ success: true, data: { profile, enrollments, test_attempts: [], purchases, total_paid, ai_summary: null, ai_test_history: [] } });
    }
    if (route === 'admin/categories') return res.json({ success: true, data: [{ id: 'cat_jee', name: 'JEE', slug: 'jee' }, { id: 'cat_neet', name: 'NEET', slug: 'neet' }, { id: 'cat_foundation', name: 'Foundation', slug: 'foundation' }] });

    // ADMIN BATCHES (syncs with Supabase when configured)
    if (route === 'admin/batches' && req.method === 'GET') {
      let list = [...store.batches];
      if (supabase) {
        try {
          const { data } = await supabase.from('batches').select('*, categories(name)').order('created_at', { ascending: false });
          if (data && data.length > 0) {
            const dbSlugs = new Set(data.map((d: any) => d.slug || d.id));
            list = [...data, ...store.batches.filter((b: any) => !dbSlugs.has(b.slug) && !dbSlugs.has(b.id))];
          }
        } catch {}
      }
      return res.json({ success: true, data: list, pagination: { page: 1, limit: 50, total: list.length, totalPages: 1 } });
    }
    if (route === 'admin/batches' && req.method === 'POST') {
      const b = req.body || {};
      const title = b.title || 'New Batch';
      const slug = b.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `batch-${Date.now()}`;
      let batch: any = { ...b, id: `batch_${Date.now()}`, title, slug, price: Number(b.price) || 0, original_price: Number(b.original_price) || 0, enrolled_count: 0, status: b.status || 'active', created_at: new Date().toISOString() };
      if (supabase) {
        try {
          const { data } = await supabase.from('batches').insert({
            title,
            slug,
            description: b.description || null,
            thumbnail_url: b.thumbnail_url || null,
            target_exam: b.target_exam || null,
            level: ['beginner', 'intermediate', 'advanced'].includes(b.level) ? b.level : 'beginner',
            price: Number(b.price) || 0,
            original_price: b.original_price ? Number(b.original_price) : null,
            status: ['draft', 'upcoming', 'active', 'completed', 'archived'].includes(b.status) ? b.status : 'active',
            is_featured: Boolean(b.is_featured),
            enrolled_count: 0,
          }).select().single();
          if (data) batch = { ...batch, ...data };
        } catch {}
      }
      store.batches.unshift(batch);
      persistStore();
      return res.status(201).json({ success: true, data: batch });
    }
    if (parts[1] === 'batches' && parts[2] && req.method === 'PUT') {
      const idx = store.batches.findIndex((b: any) => b.id === parts[2]);
      if (idx !== -1) { store.batches[idx] = { ...store.batches[idx], ...(req.body || {}) }; persistStore(); }
      if (supabase) {
        try { await supabase.from('batches').update({ ...(req.body || {}), updated_at: new Date().toISOString() }).eq('id', parts[2]); } catch {}
      }
      return res.json({ success: true, data: store.batches[idx] || req.body });
    }
    if (parts[1] === 'batches' && parts[2] && req.method === 'DELETE') {
      store.batches = store.batches.filter((b: any) => b.id !== parts[2]);
      persistStore();
      if (supabase) {
        try { await supabase.from('batches').delete().eq('id', parts[2]); } catch {}
      }
      return res.json({ success: true });
    }

    // ADMIN CLASSES
    if (route === 'admin/classes' && req.method === 'GET') return res.json({ success: true, data: store.classes });
    if (route === 'admin/classes' && req.method === 'POST') {
      const b = req.body || {};
      const slug = (b.title || 'live').replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 28);
      const roomName = `AmbitionAcademy-${slug}-${Date.now().toString(36)}`;
      const platform = b.platform || 'jitsi';
      const cls = { ...b, id: `cls_${Date.now()}`, room_name: roomName, meeting_url: b.meeting_url || (platform === 'jitsi' ? `https://meet.jit.si/${roomName}` : ''), platform, quality: b.quality || '1080p', status: b.status || 'scheduled', duration_minutes: Number(b.duration_minutes) || 60, scheduled_at: b.scheduled_at || new Date().toISOString(), created_at: new Date().toISOString() };
      store.classes.unshift(cls);
      persistStore();
      return res.status(201).json({ success: true, data: cls });
    }
    if (parts[1] === 'classes' && parts[2] && req.method === 'PUT') {
      const idx = store.classes.findIndex((c: any) => c.id === parts[2]);
      if (idx === -1) return res.status(404).json({ success: false, error: 'Class not found' });
      const upd = { ...(req.body || {}) };
      if (upd.recording_url) { upd.drive_file_id = extractDriveFileId(upd.recording_url) || undefined; upd.recording_url = toDrivePreviewUrl(upd.recording_url); }
      store.classes[idx] = { ...store.classes[idx], ...upd };
      persistStore();
      return res.json({ success: true, data: store.classes[idx] });
    }
    if (parts[1] === 'classes' && parts[2] && req.method === 'DELETE') {
      store.classes = store.classes.filter((c: any) => c.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN LECTURES
    if (route === 'admin/lectures' && req.method === 'GET') return res.json({ success: true, data: store.lectures });
    if (route === 'admin/lectures' && req.method === 'POST') {
      const b = req.body || {};
      const fid = extractDriveFileId(b.video_url || '');
      const lec = { ...b, id: `lec_${Date.now()}`, video_url: toDrivePreviewUrl(b.video_url || ''), drive_file_id: fid || undefined, is_drive_recording: Boolean(fid), duration_minutes: Number(b.duration_minutes) || 45, created_at: new Date().toISOString() };
      store.lectures.unshift(lec);
      persistStore();
      return res.status(201).json({ success: true, data: lec });
    }
    if (parts[1] === 'lectures' && parts[2] && req.method === 'DELETE') {
      store.lectures = store.lectures.filter((l: any) => l.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN STUDY MATERIALS
    if (route === 'admin/study-materials' && req.method === 'GET') return res.json({ success: true, data: store.notes });
    if (route === 'admin/study-materials' && req.method === 'POST') {
      const m = { ...(req.body || {}), id: `mat_${Date.now()}`, created_at: new Date().toISOString() };
      store.notes.unshift(m);
      persistStore();
      return res.status(201).json({ success: true, data: m });
    }
    if (parts[1] === 'study-materials' && parts[2] && req.method === 'DELETE') {
      store.notes = store.notes.filter((m: any) => m.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN SUBJECTS & CHAPTERS
    if (route === 'admin/subjects' && req.method === 'GET') return res.json({ success: true, data: store.subjects });
    if (route === 'admin/subjects' && req.method === 'POST') {
      const s = { ...(req.body || {}), id: `subj_${Date.now()}`, chapters: [], created_at: new Date().toISOString() };
      store.subjects.push(s);
      persistStore();
      return res.status(201).json({ success: true, data: s });
    }
    if (route === 'admin/chapters' && req.method === 'POST') {
      const s = store.subjects.find((x: any) => x.id === req.body?.subject_id);
      if (!s) return res.status(404).json({ success: false, error: 'Subject not found' });
      s.chapters.push({ id: `chap_${Date.now()}`, title: req.body?.title, order_index: s.chapters.length + 1 });
      persistStore();
      return res.status(201).json({ success: true, data: s });
    }
    if (parts[1] === 'subjects' && parts[3] === 'chapters' && req.method === 'DELETE') {
      const s = store.subjects.find((x: any) => x.id === parts[2]);
      if (s) { s.chapters = s.chapters.filter((c: any) => c.id !== parts[4]); persistStore(); }
      return res.json({ success: true });
    }
    if (parts[1] === 'subjects' && parts[2] && req.method === 'DELETE') {
      store.subjects = store.subjects.filter((s: any) => s.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN DPPS/TESTS
    if (route === 'admin/tests' && req.method === 'GET') return res.json({ success: true, data: store.dpps });
    if (route === 'admin/tests' && req.method === 'POST') {
      const d = { ...(req.body || {}), id: `dpp_${Date.now()}`, created_at: new Date().toISOString() };
      store.dpps.unshift(d);
      persistStore();
      return res.status(201).json({ success: true, data: d });
    }
    if (parts[1] === 'tests' && parts[2] && req.method === 'DELETE') {
      store.dpps = store.dpps.filter((d: any) => d.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN ANNOUNCEMENTS
    if (route === 'admin/announcements' && req.method === 'GET') return res.json({ success: true, data: store.announcements });
    if (route === 'admin/announcements' && req.method === 'POST') {
      const a = { ...(req.body || {}), id: `ann_${Date.now()}`, published_by: user.name, created_at: new Date().toISOString() };
      store.announcements.unshift(a);
      persistStore();
      return res.status(201).json({ success: true, data: a });
    }
    if (parts[1] === 'announcements' && parts[2] && req.method === 'DELETE') {
      store.announcements = store.announcements.filter((a: any) => a.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN DOUBTS
    if (route === 'admin/doubts' && req.method === 'GET') return res.json({ success: true, data: store.doubts });
    if (parts[1] === 'doubts' && parts[3] === 'answer' && req.method === 'POST') {
      const d = store.doubts.find((x: any) => x.id === parts[2]);
      if (!d) return res.status(404).json({ success: false, error: 'Doubt not found' });
      d.answers.push({ id: `ans_${Date.now()}`, answered_by: user.name, answer_text: req.body?.answer_text, created_at: new Date().toISOString() });
      d.status = 'answered';
      persistStore();
      return res.status(201).json({ success: true, data: d });
    }
    if (parts[1] === 'doubts' && parts[3] === 'status' && req.method === 'PUT') {
      const d = store.doubts.find((x: any) => x.id === parts[2]);
      if (d) { d.status = req.body?.status || 'resolved'; persistStore(); }
      return res.json({ success: true, data: d });
    }
    if (parts[1] === 'doubts' && parts[2] && req.method === 'DELETE') {
      store.doubts = store.doubts.filter((x: any) => x.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN GALLERY
    if (route === 'admin/gallery' && req.method === 'POST') {
      const p = { ...(req.body || {}), id: `gal_${Date.now()}`, created_at: new Date().toISOString() };
      store.gallery.unshift(p);
      persistStore();
      return res.status(201).json({ success: true, data: p });
    }
    if (parts[1] === 'gallery' && parts[2] && req.method === 'DELETE') {
      store.gallery = store.gallery.filter((x: any) => x.id !== parts[2]);
      persistStore();
      return res.json({ success: true });
    }

    // ADMIN SETTINGS
    if (route === 'admin/settings' && req.method === 'GET') return res.json({ success: true, data: { ...store.settings, drive_auth: getDriveAuthStatus() } });
    if (route === 'admin/settings' && req.method === 'PUT') {
      store.settings = { ...store.settings, ...(req.body || {}), strict_role_isolation: true, updated_at: new Date().toISOString() };
      persistStore();
      return res.json({ success: true, data: { ...store.settings, drive_auth: getDriveAuthStatus() } });
    }

    return res.json({ success: true, data: [] });
  }

  return res.status(404).json({ success: false, error: `Route /api/${route} not found` });
}
