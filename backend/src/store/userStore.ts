import fs from 'fs';
import path from 'path';

export interface LocalUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'student' | 'instructor' | 'admin';
  phone?: string;
  education?: string;
  bio?: string;
  avatar_url?: string;
  is_active: boolean;
  last_login_at?: string;
  login_count?: number;
  created_at: string;
  updated_at: string;
}

const DATA_DIR = path.join(__dirname, '../../data');
const STORE_FILE = path.join(DATA_DIR, 'users.json');

const ensureDir = () => {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
};

const loadFromDisk = (): LocalUser[] => {
  try {
    ensureDir();
    if (fs.existsSync(STORE_FILE)) {
      return JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as LocalUser[];
    }
  } catch {}
  return [];
};

const saveToDisk = (items: LocalUser[]) => {
  try {
    ensureDir();
    fs.writeFileSync(STORE_FILE, JSON.stringify(items, null, 2), 'utf-8');
  } catch (e) {
    console.error('[userStore] save failed:', e);
  }
};

class UserStore {
  private users: LocalUser[] = loadFromDisk();

  getAll(filter?: { role?: string; search?: string }): Omit<LocalUser, 'passwordHash'>[] {
    let list = [...this.users].sort(
      (a, b) =>
        new Date(b.last_login_at || b.created_at).getTime() -
        new Date(a.last_login_at || a.created_at).getTime()
    );
    if (filter?.role) list = list.filter(u => u.role === filter.role);
    if (filter?.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(u => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    }
    return list.map(({ passwordHash: _, ...rest }) => rest);
  }

  getById(id: string): LocalUser | undefined {
    return this.users.find(u => u.id === id);
  }

  getByEmail(email: string): LocalUser | undefined {
    const clean = email.trim().toLowerCase();
    return this.users.find(u => u.email.toLowerCase() === clean);
  }

  add(user: Omit<LocalUser, 'created_at' | 'updated_at'>): LocalUser {
    const now = new Date().toISOString();
    const record: LocalUser = { ...user, created_at: now, updated_at: now };
    this.users.unshift(record);
    saveToDisk(this.users);
    return record;
  }

  update(id: string, updates: Partial<Omit<LocalUser, 'id' | 'created_at'>>): Omit<LocalUser, 'passwordHash'> | null {
    const idx = this.users.findIndex(u => u.id === id);
    if (idx === -1) return null;
    this.users[idx] = { ...this.users[idx], ...updates, updated_at: new Date().toISOString() };
    saveToDisk(this.users);
    const { passwordHash: _, ...rest } = this.users[idx];
    return rest;
  }

  recordLogin(user: { id: string; email: string; name: string; role: 'student' | 'instructor' | 'admin'; avatar_url?: string }): void {
    const now = new Date().toISOString();
    const existing = this.users.find(u => u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase());
    if (existing) {
      existing.last_login_at = now;
      existing.login_count = (existing.login_count || 0) + 1;
      existing.updated_at = now;
      if (user.name && !existing.name) existing.name = user.name;
      saveToDisk(this.users);
    } else {
      this.users.unshift({
        id: user.id,
        email: user.email.toLowerCase(),
        name: user.name || user.email.split('@')[0],
        passwordHash: '',
        role: user.role,
        avatar_url: user.avatar_url,
        is_active: true,
        last_login_at: now,
        login_count: 1,
        created_at: now,
        updated_at: now,
      });
      saveToDisk(this.users);
    }
  }

  delete(id: string): boolean {
    const before = this.users.length;
    this.users = this.users.filter(u => u.id !== id);
    if (this.users.length < before) {
      saveToDisk(this.users);
      return true;
    }
    return false;
  }

  countByRole(role?: string): number {
    if (!role) return this.users.length;
    return this.users.filter(u => u.role === role).length;
  }
}

export const userStore = new UserStore();
