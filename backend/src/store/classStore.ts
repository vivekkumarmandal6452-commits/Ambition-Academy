import fs from 'fs';
import path from 'path';

export interface ClassItem {
  id: string;
  title: string;
  description?: string;
  meeting_url: string;
  room_name?: string;
  recording_url?: string;
  drive_file_id?: string;
  drive_view_url?: string;
  scheduled_at: string;
  duration_minutes: number;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  batch_id?: string;
  batch_name?: string;
  subject_name?: string;
  instructor_name?: string;
  platform?: 'jitsi' | 'youtube' | 'studio' | 'zoom' | 'gmeet' | 'gdrive' | 'other';
  quality?: '1080p' | '720p' | '480p';
  thumbnail_url?: string;
  created_at: string;
}

const DATA_DIR = path.join(__dirname, '../../data');
const STORE_FILE = path.join(DATA_DIR, 'classes.json');

const ensureDir = () => {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
};

const defaultClasses: ClassItem[] = [];

const loadFromDisk = (): ClassItem[] => {
  try {
    ensureDir();
    if (fs.existsSync(STORE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'));
      if (Array.isArray(data)) return data;
    }
  } catch {}
  return [];
};

const saveToDisk = (items: ClassItem[]) => {
  try {
    ensureDir();
    fs.writeFileSync(STORE_FILE, JSON.stringify(items, null, 2), 'utf-8');
  } catch (e) {
    console.error('[classStore] save failed:', e);
  }
};

class ClassStore {
  private classes: ClassItem[] = loadFromDisk();

  getAll(filter?: { status?: string; batch_id?: string }): ClassItem[] {
    let items = [...this.classes].sort((a, b) => {
      const rank = { live: 0, scheduled: 1, completed: 2, cancelled: 3 };
      const rDiff = (rank[a.status] ?? 4) - (rank[b.status] ?? 4);
      if (rDiff !== 0) return rDiff;
      return new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime();
    });
    if (filter?.status) items = items.filter(c => c.status === filter.status);
    if (filter?.batch_id) items = items.filter(c => c.batch_id === filter.batch_id);
    return items;
  }

  getById(id: string): ClassItem | undefined {
    return this.classes.find(c => c.id === id);
  }

  add(item: Partial<ClassItem>): ClassItem {
    const slug = (item.title || 'live-class').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28);
    const roomName = item.room_name || `AmbitionAcademy-${slug}-${Date.now().toString(36)}`;
    const platform = item.platform || 'jitsi';
    const defaultMeetingUrl = platform === 'jitsi' ? `https://meet.jit.si/${roomName}` : (item.meeting_url || '');

    const newItem: ClassItem = {
      id: item.id || `cls_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: item.title || 'Live Class',
      description: item.description || '',
      meeting_url: item.meeting_url || defaultMeetingUrl,
      room_name: roomName,
      recording_url: item.recording_url,
      drive_file_id: item.drive_file_id,
      drive_view_url: item.drive_view_url,
      scheduled_at: item.scheduled_at || new Date().toISOString(),
      duration_minutes: Number(item.duration_minutes) || 60,
      status: item.status || 'scheduled',
      batch_id: item.batch_id,
      batch_name: item.batch_name || 'All Batches',
      subject_name: item.subject_name || 'General',
      instructor_name: item.instructor_name || 'Faculty',
      platform,
      quality: item.quality || '1080p',
      thumbnail_url: item.thumbnail_url || 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=800&q=80',
      created_at: item.created_at || new Date().toISOString(),
    };
    this.classes.unshift(newItem);
    saveToDisk(this.classes);
    return newItem;
  }

  update(id: string, updates: Partial<ClassItem>): ClassItem | null {
    const idx = this.classes.findIndex(c => c.id === id);
    if (idx === -1) return null;
    this.classes[idx] = { ...this.classes[idx], ...updates };
    saveToDisk(this.classes);
    return this.classes[idx];
  }

  delete(id: string): boolean {
    const before = this.classes.length;
    this.classes = this.classes.filter(c => c.id !== id);
    if (this.classes.length < before) { saveToDisk(this.classes); return true; }
    return false;
  }

  autoUpdateStatuses() {
    const now = new Date();
    let changed = false;
    this.classes = this.classes.map(c => {
      if (c.status === 'live') {
        const endTime = new Date(new Date(c.scheduled_at).getTime() + Math.max(c.duration_minutes, 60) * 60000);
        // Only auto-complete if scheduled more than 12 hours past end (so live test sessions stay live)
        if (now.getTime() - endTime.getTime() > 12 * 3600000) {
          changed = true;
          return { ...c, status: 'completed' };
        }
      }
      return c;
    });
    if (changed) saveToDisk(this.classes);
  }
}

export const classStore = new ClassStore();
