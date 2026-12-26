import fs from 'fs';
import path from 'path';

export interface ChatMessage {
  id: string;
  class_id: string;
  user_id: string;
  user_name: string;
  role: 'admin' | 'instructor' | 'student';
  text: string;
  is_pinned?: boolean;
  created_at: string;
}

export interface LivePoll {
  id: string;
  class_id: string;
  question: string;
  options: { label: 'A' | 'B' | 'C' | 'D'; text: string; votes: number }[];
  correct_option?: 'A' | 'B' | 'C' | 'D';
  voters: Record<string, 'A' | 'B' | 'C' | 'D'>;
  is_active: boolean;
  created_at: string;
}

export interface RaisedHand {
  user_id: string;
  user_name: string;
  note?: string;
  raised_at: string;
}

interface LiveRoomDB {
  messages: Record<string, ChatMessage[]>;
  polls: Record<string, LivePoll[]>;
  hands: Record<string, RaisedHand[]>;
}

const DATA_DIR = path.join(__dirname, '../../data');
const STORE_FILE = path.join(DATA_DIR, 'live_rooms.json');

const ensureDir = () => {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
};

const load = (): LiveRoomDB => {
  try {
    ensureDir();
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8'));
      return {
        messages: parsed.messages || {},
        polls: parsed.polls || {},
        hands: parsed.hands || {},
      };
    }
  } catch {}
  return { messages: {}, polls: {}, hands: {} };
};

const save = (db: LiveRoomDB) => {
  try {
    ensureDir();
    fs.writeFileSync(STORE_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (e) {
    console.error('[liveRoomStore] save failed:', e);
  }
};

class LiveRoomStore {
  private db: LiveRoomDB = load();

  getMessages(classId: string): ChatMessage[] {
    if (!this.db.messages[classId]) {
      this.db.messages[classId] = [
        {
          id: `welcome_${classId}`,
          class_id: classId,
          user_id: 'system',
          user_name: 'Ambition Live Host',
          role: 'admin',
          text: 'Welcome to the live classroom! Use this chat to ask doubts and participate in live polls.',
          is_pinned: true,
          created_at: new Date().toISOString(),
        },
      ];
    }
    return this.db.messages[classId].slice(-120);
  }

  addMessage(msg: Omit<ChatMessage, 'id' | 'created_at'>): ChatMessage {
    if (!this.db.messages[msg.class_id]) {
      this.getMessages(msg.class_id);
    }
    const record: ChatMessage = {
      ...msg,
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    this.db.messages[msg.class_id].push(record);
    if (this.db.messages[msg.class_id].length > 200) {
      this.db.messages[msg.class_id] = this.db.messages[msg.class_id].slice(-200);
    }
    save(this.db);
    return record;
  }

  clearMessages(classId: string): void {
    delete this.db.messages[classId];
    save(this.db);
  }

  getPolls(classId: string): LivePoll[] {
    return (this.db.polls[classId] || []).slice(0, 10);
  }

  createPoll(classId: string, question: string, optionTexts: Record<'A' | 'B' | 'C' | 'D', string>, correctOption?: 'A' | 'B' | 'C' | 'D'): LivePoll {
    if (!this.db.polls[classId]) this.db.polls[classId] = [];
    // Close previous active polls
    this.db.polls[classId].forEach(p => { p.is_active = false; });

    const poll: LivePoll = {
      id: `poll_${Date.now()}`,
      class_id: classId,
      question,
      options: (['A', 'B', 'C', 'D'] as const).map(label => ({
        label,
        text: optionTexts[label] || `Option ${label}`,
        votes: 0,
      })),
      correct_option: correctOption,
      voters: {},
      is_active: true,
      created_at: new Date().toISOString(),
    };
    this.db.polls[classId].unshift(poll);
    save(this.db);
    return poll;
  }

  votePoll(classId: string, pollId: string, userId: string, choice: 'A' | 'B' | 'C' | 'D'): LivePoll | null {
    const list = this.db.polls[classId] || [];
    const poll = list.find(p => p.id === pollId);
    if (!poll || !poll.is_active) return null;

    const prev = poll.voters[userId];
    if (prev === choice) return poll;

    if (prev) {
      const prevOpt = poll.options.find(o => o.label === prev);
      if (prevOpt && prevOpt.votes > 0) prevOpt.votes--;
    }
    poll.voters[userId] = choice;
    const opt = poll.options.find(o => o.label === choice);
    if (opt) opt.votes++;

    save(this.db);
    return poll;
  }

  closePoll(classId: string, pollId: string): LivePoll | null {
    const list = this.db.polls[classId] || [];
    const poll = list.find(p => p.id === pollId);
    if (!poll) return null;
    poll.is_active = false;
    save(this.db);
    return poll;
  }

  // Raise Hand Queue
  getRaisedHands(classId: string): RaisedHand[] {
    return this.db.hands[classId] || [];
  }

  toggleHand(classId: string, userId: string, userName: string, note?: string): { raised: boolean; hands: RaisedHand[] } {
    if (!this.db.hands[classId]) this.db.hands[classId] = [];
    const idx = this.db.hands[classId].findIndex(h => h.user_id === userId);
    if (idx !== -1) {
      this.db.hands[classId].splice(idx, 1);
      save(this.db);
      return { raised: false, hands: this.db.hands[classId] };
    }
    this.db.hands[classId].push({
      user_id: userId,
      user_name: userName,
      note: note ? String(note).slice(0, 120) : undefined,
      raised_at: new Date().toISOString(),
    });
    save(this.db);
    return { raised: true, hands: this.db.hands[classId] };
  }

  dismissHand(classId: string, userId: string): RaisedHand[] {
    if (!this.db.hands[classId]) return [];
    this.db.hands[classId] = this.db.hands[classId].filter(h => h.user_id !== userId);
    save(this.db);
    return this.db.hands[classId];
  }
}

export const liveRoomStore = new LiveRoomStore();
