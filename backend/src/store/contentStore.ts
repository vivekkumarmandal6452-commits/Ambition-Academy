import fs from 'fs';
import path from 'path';

export interface LectureItem {
  id: string;
  batch_id?: string;
  batch_name?: string;
  subject_id?: string;
  subject_name: string;
  chapter_id?: string;
  chapter_title?: string;
  title: string;
  description?: string;
  video_url: string;
  drive_file_id?: string;
  thumbnail_url?: string;
  duration_minutes: number;
  instructor_name?: string;
  is_drive_recording?: boolean;
  is_preview?: boolean;
  created_at: string;
}

export interface SubjectItem {
  id: string;
  batch_id: string;
  batch_name?: string;
  name: string;
  color: string;
  order_index: number;
  chapters: { id: string; title: string; order_index: number }[];
  created_at: string;
}

export interface DppTestItem {
  id: string;
  batch_id?: string;
  batch_name?: string;
  subject_name?: string;
  title: string;
  description?: string;
  kind: 'dpp' | 'test';
  type?: 'chapter' | 'subject' | 'full_test' | 'mock';
  total_questions: number;
  duration_minutes: number;
  due_date?: string;
  pdf_url?: string;
  is_published: boolean;
  questions?: {
    id: string;
    question_text: string;
    options: { A: string; B: string; C: string; D: string };
    correct: 'A' | 'B' | 'C' | 'D';
    explanation?: string;
  }[];
  created_at: string;
}

export interface DoubtItem {
  id: string;
  student_id: string;
  student_name: string;
  student_email?: string;
  batch_name?: string;
  subject_name?: string;
  title: string;
  description: string;
  image_url?: string;
  status: 'pending' | 'answered' | 'resolved';
  answers: { id: string; answered_by: string; answer_text: string; created_at: string }[];
  created_at: string;
  updated_at: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  type: 'general' | 'batch' | 'class' | 'test';
  batch_id?: string;
  batch_name?: string;
  published_by: string;
  is_pinned?: boolean;
  is_active: boolean;
  created_at: string;
}

export interface PlatformSettings {
  academy_name: string;
  tagline: string;
  google_drive_folder_id: string;
  google_drive_folder_url: string;
  auto_publish_recording: boolean;
  default_live_platform: 'jitsi' | 'youtube' | 'studio' | 'zoom' | 'gmeet';
  default_stream_quality: '1080p' | '720p' | '480p';
  jitsi_domain: string;
  strict_role_isolation: boolean;
  updated_at: string;
}

export const DEFAULT_DRIVE_FOLDER_ID = '1Akh9KQk__3RSzBIGB8zL9u5P2bOBM43I';
export const DEFAULT_DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${DEFAULT_DRIVE_FOLDER_ID}?usp=sharing`;

interface ContentDB {
  lectures: LectureItem[];
  subjects: SubjectItem[];
  dpps: DppTestItem[];
  doubts: DoubtItem[];
  announcements: AnnouncementItem[];
  settings: PlatformSettings;
}

const DATA_DIR = path.join(__dirname, '../../data');
const STORE_FILE = path.join(DATA_DIR, 'content.json');

const defaultData: ContentDB = {
  lectures: [],
  subjects: [],
  dpps: [],
  doubts: [],
  announcements: [],
  settings: {
    academy_name: 'Ambition Academy',
    tagline: 'Learn. Achieve. Go Beyond.',
    google_drive_folder_id: DEFAULT_DRIVE_FOLDER_ID,
    google_drive_folder_url: DEFAULT_DRIVE_FOLDER_URL,
    auto_publish_recording: true,
    default_live_platform: 'jitsi',
    default_stream_quality: '1080p',
    jitsi_domain: 'meet.jit.si',
    strict_role_isolation: true,
    updated_at: new Date().toISOString(),
  },
};

const ensureDir = () => {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
};

const load = (): ContentDB => {
  try {
    ensureDir();
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'));
      return {
        lectures: parsed.lectures || defaultData.lectures,
        subjects: parsed.subjects || defaultData.subjects,
        dpps: parsed.dpps || defaultData.dpps,
        doubts: parsed.doubts || defaultData.doubts,
        announcements: parsed.announcements || defaultData.announcements,
        settings: { ...defaultData.settings, ...(parsed.settings || {}) },
      };
    }
  } catch {}
  return JSON.parse(JSON.stringify(defaultData));
};

const save = (db: ContentDB) => {
  try {
    ensureDir();
    fs.writeFileSync(STORE_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (e) {
    console.error('[contentStore] save failed:', e);
  }
};

class ContentStore {
  private db: ContentDB = load();

  // Lectures
  getLectures(filter?: { batch_id?: string; subject_name?: string }): LectureItem[] {
    let list = [...this.db.lectures].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (filter?.batch_id) list = list.filter(l => l.batch_id === filter.batch_id);
    if (filter?.subject_name) list = list.filter(l => l.subject_name.toLowerCase() === filter.subject_name!.toLowerCase());
    return list;
  }
  getLectureById(id: string): LectureItem | undefined {
    return this.db.lectures.find(l => l.id === id);
  }
  addLecture(item: Partial<LectureItem>): LectureItem {
    const record: LectureItem = {
      id: item.id || `lec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      batch_id: item.batch_id,
      batch_name: item.batch_name || 'All Batches',
      subject_id: item.subject_id,
      subject_name: item.subject_name || 'General',
      chapter_id: item.chapter_id,
      chapter_title: item.chapter_title || '',
      title: item.title || 'Recorded Lecture',
      description: item.description || '',
      video_url: item.video_url || '',
      drive_file_id: item.drive_file_id,
      thumbnail_url: item.thumbnail_url || 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=800&q=80',
      duration_minutes: Number(item.duration_minutes) || 45,
      instructor_name: item.instructor_name || 'Faculty',
      is_drive_recording: Boolean(item.is_drive_recording),
      is_preview: Boolean(item.is_preview),
      created_at: item.created_at || new Date().toISOString(),
    };
    this.db.lectures.unshift(record);
    save(this.db);
    return record;
  }
  updateLecture(id: string, updates: Partial<LectureItem>): LectureItem | null {
    const idx = this.db.lectures.findIndex(l => l.id === id);
    if (idx === -1) return null;
    this.db.lectures[idx] = { ...this.db.lectures[idx], ...updates };
    save(this.db);
    return this.db.lectures[idx];
  }
  deleteLecture(id: string): boolean {
    const len = this.db.lectures.length;
    this.db.lectures = this.db.lectures.filter(l => l.id !== id);
    if (this.db.lectures.length < len) { save(this.db); return true; }
    return false;
  }

  // Subjects & Chapters
  getSubjects(batchId?: string): SubjectItem[] {
    if (batchId) return this.db.subjects.filter(s => s.batch_id === batchId);
    return [...this.db.subjects];
  }
  addSubject(item: Partial<SubjectItem>): SubjectItem {
    const record: SubjectItem = {
      id: item.id || `subj_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      batch_id: item.batch_id || '',
      batch_name: item.batch_name || 'All Batches',
      name: item.name || 'New Subject',
      color: item.color || '#7C3AED',
      order_index: Number(item.order_index) || this.db.subjects.length + 1,
      chapters: item.chapters || [],
      created_at: new Date().toISOString(),
    };
    this.db.subjects.push(record);
    save(this.db);
    return record;
  }
  addChapter(subjectId: string, title: string): SubjectItem | null {
    const subj = this.db.subjects.find(s => s.id === subjectId);
    if (!subj) return null;
    subj.chapters.push({
      id: `chap_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title,
      order_index: subj.chapters.length + 1,
    });
    save(this.db);
    return subj;
  }
  deleteSubject(id: string): boolean {
    const len = this.db.subjects.length;
    this.db.subjects = this.db.subjects.filter(s => s.id !== id);
    if (this.db.subjects.length < len) { save(this.db); return true; }
    return false;
  }
  deleteChapter(subjectId: string, chapterId: string): boolean {
    const subj = this.db.subjects.find(s => s.id === subjectId);
    if (!subj) return false;
    const len = subj.chapters.length;
    subj.chapters = subj.chapters.filter(c => c.id !== chapterId);
    if (subj.chapters.length < len) { save(this.db); return true; }
    return false;
  }

  // DPPs & Tests
  getDpps(kind?: 'dpp' | 'test'): DppTestItem[] {
    let list = [...this.db.dpps].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (kind) list = list.filter(d => d.kind === kind);
    return list;
  }
  addDpp(item: Partial<DppTestItem>): DppTestItem {
    const record: DppTestItem = {
      id: item.id || `${item.kind === 'test' ? 'tst' : 'dpp'}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      batch_id: item.batch_id,
      batch_name: item.batch_name || 'All Batches',
      subject_name: item.subject_name || 'General',
      title: item.title || 'Practice Set',
      description: item.description || '',
      kind: item.kind || 'dpp',
      type: item.type || 'chapter',
      total_questions: Number(item.total_questions) || (item.questions?.length || 10),
      duration_minutes: Number(item.duration_minutes) || 30,
      due_date: item.due_date || new Date(Date.now() + 86400000 * 3).toISOString(),
      pdf_url: item.pdf_url,
      is_published: item.is_published !== false,
      questions: item.questions || [],
      created_at: new Date().toISOString(),
    };
    this.db.dpps.unshift(record);
    save(this.db);
    return record;
  }
  deleteDpp(id: string): boolean {
    const len = this.db.dpps.length;
    this.db.dpps = this.db.dpps.filter(d => d.id !== id);
    if (this.db.dpps.length < len) { save(this.db); return true; }
    return false;
  }

  // Doubts
  getDoubts(filter?: { status?: string; student_id?: string }): DoubtItem[] {
    let list = [...this.db.doubts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (filter?.status) list = list.filter(d => d.status === filter.status);
    if (filter?.student_id) list = list.filter(d => d.student_id === filter.student_id);
    return list;
  }
  addDoubt(item: Partial<DoubtItem>): DoubtItem {
    const now = new Date().toISOString();
    const record: DoubtItem = {
      id: `dbt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      student_id: item.student_id || 'unknown',
      student_name: item.student_name || 'Student',
      student_email: item.student_email,
      batch_name: item.batch_name || 'General',
      subject_name: item.subject_name || 'Physics',
      title: item.title || 'Student Doubt',
      description: item.description || '',
      image_url: item.image_url,
      status: 'pending',
      answers: [],
      created_at: now,
      updated_at: now,
    };
    this.db.doubts.unshift(record);
    save(this.db);
    return record;
  }
  answerDoubt(id: string, answerText: string, answeredBy: string): DoubtItem | null {
    const doubt = this.db.doubts.find(d => d.id === id);
    if (!doubt) return null;
    doubt.answers.push({
      id: `ans_${Date.now()}`,
      answered_by: answeredBy,
      answer_text: answerText,
      created_at: new Date().toISOString(),
    });
    doubt.status = 'answered';
    doubt.updated_at = new Date().toISOString();
    save(this.db);
    return doubt;
  }
  updateDoubtStatus(id: string, status: 'pending' | 'answered' | 'resolved'): DoubtItem | null {
    const doubt = this.db.doubts.find(d => d.id === id);
    if (!doubt) return null;
    doubt.status = status;
    doubt.updated_at = new Date().toISOString();
    save(this.db);
    return doubt;
  }
  deleteDoubt(id: string): boolean {
    const len = this.db.doubts.length;
    this.db.doubts = this.db.doubts.filter(d => d.id !== id);
    if (this.db.doubts.length < len) { save(this.db); return true; }
    return false;
  }

  // Announcements
  getAnnouncements(batchId?: string): AnnouncementItem[] {
    let list = [...this.db.announcements].sort((a, b) => {
      if (Boolean(b.is_pinned) !== Boolean(a.is_pinned)) return b.is_pinned ? 1 : -1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    if (batchId) list = list.filter(a => !a.batch_id || a.batch_id === batchId);
    return list;
  }
  addAnnouncement(item: Partial<AnnouncementItem>): AnnouncementItem {
    const record: AnnouncementItem = {
      id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: item.title || 'Announcement',
      content: item.content || '',
      type: item.type || 'general',
      batch_id: item.batch_id || undefined,
      batch_name: item.batch_name || 'All Batches',
      published_by: item.published_by || 'Admin',
      is_pinned: Boolean(item.is_pinned),
      is_active: true,
      created_at: new Date().toISOString(),
    };
    this.db.announcements.unshift(record);
    save(this.db);
    return record;
  }
  deleteAnnouncement(id: string): boolean {
    const len = this.db.announcements.length;
    this.db.announcements = this.db.announcements.filter(a => a.id !== id);
    if (this.db.announcements.length < len) { save(this.db); return true; }
    return false;
  }

  // Settings
  getSettings(): PlatformSettings {
    return { ...this.db.settings };
  }
  updateSettings(updates: Partial<PlatformSettings>): PlatformSettings {
    this.db.settings = {
      ...this.db.settings,
      ...updates,
      strict_role_isolation: true, // Always enforce strict role separation
      updated_at: new Date().toISOString(),
    };
    save(this.db);
    return { ...this.db.settings };
  }
}

export const contentStore = new ContentStore();
