import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, Clock, Video, Calendar, Play, X, MessageSquare,
  Send, Radio, BarChart2, HardDrive, ExternalLink, CheckCircle, AlertTriangle,
  Hand, NotebookPen, Download, Maximize2, Minimize2,
} from 'lucide-react';
import { classService } from '../../services';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { LiveClass } from '../../types';
import { TableSkeleton, EmptyState, Badge } from '../../components/ui';
import {
  getEmbedVideoUrl,
  isDirectVideoFile,
  isJitsiUrl,
  canEmbedInIframe,
  isExternalMeetingUrl,
  isDriveFolderUrl,
  isDriveUrl,
  getExternalOpenUrl,
} from '../../utils/media';
import toast from 'react-hot-toast';

const LiveCountdown: React.FC<{ targetDate: string }> = ({ targetDate }) => {
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0, isPast: false });

  useEffect(() => {
    const calc = () => {
      const diff = new Date(targetDate).getTime() - Date.now();
      if (diff <= 0) { setTimeLeft({ hours: 0, minutes: 0, seconds: 0, isPast: true }); return; }
      setTimeLeft({
        hours: Math.floor(diff / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
        isPast: false,
      });
    };
    calc();
    const t = setInterval(calc, 1000);
    return () => clearInterval(t);
  }, [targetDate]);

  if (timeLeft.isPast) {
    return <span className="badge badge-warning" style={{ fontSize: 10 }}>Starting Soon</span>;
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(15,23,42,0.85)', border: '1px solid rgba(124,58,237,0.45)', padding: '3px 10px', borderRadius: 100, color: '#C4B5FD', fontSize: 11, fontWeight: 700, fontFamily: 'monospace' }}>
      <Clock size={11} />
      {String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}
    </span>
  );
};

interface ChatMsg {
  id: string;
  user_name: string;
  role: string;
  text: string;
  created_at: string;
}

interface Poll {
  id: string;
  question: string;
  options: { label: 'A' | 'B' | 'C' | 'D'; text: string; votes: number }[];
  correct_option?: 'A' | 'B' | 'C' | 'D';
  voters?: Record<string, string>;
  is_active: boolean;
}

const LiveClassesPage: React.FC = () => {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [lectures, setLectures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('');
  const [selectedClass, setSelectedClass] = useState<LiveClass | null>(null);
  const [selectedRecording, setSelectedRecording] = useState<any | null>(null);

  // Advanced Classroom Controls
  const [theaterMode, setTheaterMode] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [sideTab, setSideTab] = useState<'chat' | 'polls' | 'notes'>('chat');
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [inputMsg, setInputMsg] = useState('');
  const [polls, setPolls] = useState<Poll[]>([]);
  const [handRaised, setHandRaised] = useState(false);
  const [classNote, setClassNote] = useState('');

  useEffect(() => {
    document.title = 'Live Classes & Recordings | Ambition Academy';
    loadAll();
    // Auto-sync live class status every 8s (PW-style): instant unlock when Admin clicks "Go Live Now"
    const poll = window.setInterval(() => {
      classService.getAll().then(res => {
        const list = res.data || [];
        setClasses(list);
        setSelectedClass(prev => {
          if (!prev) return null;
          const fresh = list.find((c: LiveClass) => c.id === prev.id);
          return fresh || prev;
        });
      }).catch(() => {});
    }, 8000);
    return () => window.clearInterval(poll);
  }, []);

  // Auto-open specific class immediately via SPA query param (?classId=...) — ZERO reload!
  useEffect(() => {
    const classId = searchParams.get('classId');
    if (classId && classes.length > 0 && !selectedClass) {
      const target = classes.find(c => c.id === classId);
      if (target) setSelectedClass(target);
    }
  }, [searchParams, classes]);

  useEffect(() => {
    if (!selectedClass) return;
    setClassNote(localStorage.getItem(`ambition_note_${selectedClass.id}`) || '');
    loadRoom(selectedClass.id);
    const interval = window.setInterval(() => loadRoom(selectedClass.id), 3500);
    return () => window.clearInterval(interval);
  }, [selectedClass?.id]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [clsRes, lecRes] = await Promise.allSettled([
        classService.getAll(),
        api.get('/api/content/lectures'),
      ]);
      if (clsRes.status === 'fulfilled') setClasses(clsRes.value.data || []);
      if (lecRes.status === 'fulfilled') setLectures(lecRes.value.data?.data || []);
    } finally {
      setLoading(false);
    }
  };

  const loadRoom = async (classId: string) => {
    try {
      const [cRes, pRes, hRes] = await Promise.allSettled([
        api.get(`/api/classes/${classId}/chat`),
        api.get(`/api/classes/${classId}/polls`),
        api.get(`/api/classes/${classId}/hands`),
      ]);
      if (cRes.status === 'fulfilled') setChatMessages(cRes.value.data?.data || []);
      if (pRes.status === 'fulfilled') setPolls(pRes.value.data?.data || []);
      if (hRes.status === 'fulfilled' && profile?.id) {
        const list = hRes.value.data?.data || [];
        setHandRaised(list.some((h: any) => h.user_id === profile.id));
      }
    } catch {}
  };

  const toggleHand = async () => {
    if (!selectedClass) return;
    try {
      const { data } = await api.post(`/api/classes/${selectedClass.id}/hands/toggle`);
      setHandRaised(Boolean(data?.data?.raised));
      toast.success(data?.data?.raised ? 'Hand raised! Faculty will see you.' : 'Hand lowered');
    } catch { toast.error('Could not toggle hand'); }
  };

  const sendReaction = async (emoji: string) => {
    if (!selectedClass) return;
    try {
      await api.post(`/api/classes/${selectedClass.id}/chat`, { text: emoji });
      loadRoom(selectedClass.id);
    } catch {}
  };

  const saveClassNote = (val: string) => {
    setClassNote(val);
    if (selectedClass) localStorage.setItem(`ambition_note_${selectedClass.id}`, val);
  };

  const downloadNotes = () => {
    if (!classNote.trim()) { toast.error('Write some notes first!'); return; }
    const blob = new Blob([`${selectedClass?.title || 'Class Notes'}\n\n${classNote}`], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(selectedClass?.title || 'notes').replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`;
    a.click();
    toast.success('Notes downloaded!');
  };

  const closeClassroom = () => {
    setSelectedClass(null);
    setTheaterMode(false);
    if (searchParams.get('classId')) {
      searchParams.delete('classId');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !inputMsg.trim()) return;
    try {
      await api.post(`/api/classes/${selectedClass.id}/chat`, { text: inputMsg.trim() });
      setInputMsg('');
      loadRoom(selectedClass.id);
    } catch {
      toast.error('Failed to send message');
    }
  };

  const handleVote = async (pollId: string, choice: 'A' | 'B' | 'C' | 'D') => {
    if (!selectedClass) return;
    try {
      await api.post(`/api/classes/${selectedClass.id}/polls/${pollId}/vote`, { choice });
      toast.success(`Voted ${choice}!`);
      loadRoom(selectedClass.id);
    } catch {
      toast.error('Could not submit vote');
    }
  };

  const liveNow = classes.filter(c => c.status === 'live');
  const upcoming = classes.filter(c => c.status === 'scheduled');
  const visibleClasses = filter === 'recordings'
    ? []
    : filter
    ? classes.filter(c => c.status === filter)
    : classes;

  const activePollCount = polls.filter(p => p.is_active).length;

  return (
    <div style={{ padding: '24px 28px', maxWidth: 1280, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 12px', borderRadius: 100, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.3)', marginBottom: 8 }}>
            <Radio size={13} color="#EF4444" />
            <span style={{ color: '#EF4444', fontSize: 11, fontWeight: 800, letterSpacing: '0.06em' }}>PW-STYLE LIVE CLASSROOM</span>
          </div>
          <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.8rem' }}>
            Live Classes &amp; Recordings
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Interactive HD live sessions with real-time chat, live polls, and Google Drive recorded lectures.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <div className="card" style={{ padding: '10px 18px', textAlign: 'center', borderColor: liveNow.length > 0 ? 'rgba(239,68,68,0.4)' : undefined }}>
            <span style={{ fontSize: 20, fontWeight: 900, color: '#EF4444', display: 'block', lineHeight: 1 }}>{liveNow.length}</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>LIVE NOW</span>
          </div>
          <div className="card" style={{ padding: '10px 18px', textAlign: 'center' }}>
            <span style={{ fontSize: 20, fontWeight: 900, color: 'var(--primary-light)', display: 'block', lineHeight: 1 }}>{upcoming.length}</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>UPCOMING</span>
          </div>
          <div className="card" style={{ padding: '10px 18px', textAlign: 'center' }}>
            <span style={{ fontSize: 20, fontWeight: 900, color: '#10B981', display: 'block', lineHeight: 1 }}>{lectures.length}</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>RECORDINGS</span>
          </div>
        </div>
      </div>

      {/* Featured LIVE NOW Hero */}
      {liveNow.length > 0 && filter !== 'recordings' && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: 'linear-gradient(135deg, rgba(239,68,68,0.2) 0%, rgba(124,58,237,0.18) 100%)',
            border: '2px solid rgba(239,68,68,0.7)',
            borderRadius: 24,
            padding: 26,
            marginBottom: 28,
            boxShadow: '0 20px 50px rgba(239,68,68,0.16)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="live-dot" />
              <span style={{ color: '#EF4444', fontWeight: 900, fontSize: 12, letterSpacing: '0.08em' }}>STREAMING LIVE RIGHT NOW</span>
            </div>
            <Badge variant="live">{liveNow[0].quality || '1080p'} HD • {(liveNow[0].platform || 'jitsi').toUpperCase()}</Badge>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 22, alignItems: 'center' }}>
            <div>
              <p style={{ color: 'var(--primary-light)', fontSize: 13, fontWeight: 800, marginBottom: 4 }}>
                {liveNow[0].batch_name} • {liveNow[0].subject_name}
              </p>
              <h2 style={{ color: 'var(--text)', fontSize: '1.45rem', fontWeight: 900, fontFamily: 'var(--font-display)', marginBottom: 8 }}>
                {liveNow[0].title}
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6, marginBottom: 18 }}>
                {liveNow[0].description || 'Join the interactive classroom to participate in live polls, chat with faculty, and clear your doubts live!'}
              </p>
              <button
                onClick={() => setSelectedClass(liveNow[0])}
                className="btn-primary"
                style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)', padding: '12px 24px', fontSize: 15, fontWeight: 800 }}
              >
                <Play size={18} fill="white" /> Join Live Classroom Now
              </button>
            </div>
            <div
              onClick={() => setSelectedClass(liveNow[0])}
              style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', cursor: 'pointer', aspectRatio: '16/9', background: '#000', border: '1px solid rgba(255,255,255,0.18)' }}
            >
              <img src={liveNow[0].thumbnail_url || 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=800&q=80'} alt="Live" style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
              <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: 62, height: 62, borderRadius: '50%', background: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 28px rgba(239,68,68,0.8)' }}>
                  <Play size={24} fill="white" color="white" style={{ marginLeft: 4 }} />
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, overflowX: 'auto', paddingBottom: 4 }}>
        {[
          { label: 'All Classes', value: '' },
          { label: '🔴 Live Now', value: 'live' },
          { label: '⏰ Upcoming', value: 'scheduled' },
          { label: '✅ Past Classes', value: 'completed' },
          { label: '💾 Drive Recordings', value: 'recordings' },
        ].map(tab => (
          <button
            key={tab.value}
            onClick={() => setFilter(tab.value)}
            style={{
              padding: '10px 18px', borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: 'pointer',
              background: filter === tab.value ? 'var(--primary)' : 'var(--card)',
              color: filter === tab.value ? 'white' : 'var(--text-muted)',
              border: filter === tab.value ? '1px solid var(--primary)' : '1px solid var(--border)',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Live / Scheduled Classes */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : filter !== 'recordings' && (
        visibleClasses.length === 0 ? (
          <EmptyState icon={<Video size={48} />} title="No live classes found" description="Check back soon or switch to Drive Recordings to revise!" />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 20, marginBottom: 36 }}>
            {visibleClasses.map((cls, i) => (
              <motion.div
                key={cls.id}
                className="card"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', border: cls.status === 'live' ? '1.5px solid #EF4444' : '1px solid var(--border)' }}
              >
                <div style={{ position: 'relative', height: 165, background: '#000' }}>
                  <img src={cls.thumbnail_url || 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=600&q=80'} alt={cls.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.82) 0%, transparent 60%)' }} />
                  <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6 }}>
                    {cls.status === 'live' && <span className="badge badge-live" style={{ fontSize: 10 }}>● LIVE NOW</span>}
                    {cls.status === 'scheduled' && <span style={{ background: 'rgba(59,130,246,0.9)', color: 'white', fontSize: 10, fontWeight: 800, padding: '3px 9px', borderRadius: 6 }}>UPCOMING</span>}
                    {cls.status === 'completed' && <span style={{ background: 'rgba(16,185,129,0.9)', color: 'white', fontSize: 10, fontWeight: 800, padding: '3px 9px', borderRadius: 6 }}>{cls.recording_url ? 'DRIVE RECORDING' : 'ENDED'}</span>}
                  </div>
                  <div style={{ position: 'absolute', bottom: 10, left: 12, right: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#C4B5FD', fontSize: 11, fontWeight: 800, textTransform: 'uppercase' }}>{cls.subject_name || 'General'}</span>
                    {cls.status === 'scheduled' && <LiveCountdown targetDate={cls.scheduled_at} />}
                  </div>
                </div>
                <div style={{ padding: 20, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.02rem', marginBottom: 8 }}>{cls.title}</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, color: 'var(--text-muted)', fontSize: 12, marginBottom: 14 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={12} /> {new Date(cls.scheduled_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Clock size={12} /> {new Date(cls.scheduled_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                      <span style={{ fontWeight: 700, color: 'var(--text)' }}>{cls.instructor_name || 'Faculty'}</span>
                    </div>
                  </div>
                  {cls.status === 'live' ? (
                    <button onClick={() => setSelectedClass(cls)} className="btn-primary" style={{ width: '100%', justifyContent: 'center', background: '#EF4444', padding: '10px' }}>
                      <Zap size={16} /> Join Live Classroom
                    </button>
                  ) : cls.status === 'completed' && cls.recording_url ? (
                    <button onClick={() => setSelectedRecording({ title: cls.title, video_url: cls.recording_url, subject_name: cls.subject_name, is_drive_recording: true })} className="btn-primary" style={{ width: '100%', justifyContent: 'center', background: '#10B981', padding: '10px' }}>
                      <Play size={16} /> Watch Drive Recording
                    </button>
                  ) : cls.status === 'completed' ? (
                    <button
                      onClick={() => setSelectedClass(cls)}
                      className="btn-secondary"
                      style={{ width: '100%', justifyContent: 'center', padding: '10px', opacity: 0.75 }}
                    >
                      <CheckCircle size={14} /> Class Ended • Recording Pending
                    </button>
                  ) : (
                    <button
                      onClick={() => setSelectedClass(cls)}
                      className="btn-secondary"
                      style={{ width: '100%', justifyContent: 'center', padding: '10px', opacity: 0.9 }}
                    >
                      <Clock size={14} /> Waiting for Host to Go Live
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )
      )}

      {/* Google Drive Recorded Lectures Library */}
      {(filter === '' || filter === 'recordings') && lectures.length > 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <HardDrive size={20} color="#10B981" />
            <h2 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.35rem' }}>
              Recorded Lectures Vault
            </h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 18 }}>
            {lectures.map(lec => (
              <div key={lec.id} className="card" style={{ overflow: 'hidden', cursor: 'pointer' }} onClick={() => setSelectedRecording(lec)}>
                <div style={{ position: 'relative', height: 155, background: '#000' }}>
                  <img src={lec.thumbnail_url || 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=600&q=80'} alt={lec.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
                  {lec.is_drive_recording && (
                    <span style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(16,185,129,0.92)', color: 'white', fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <HardDrive size={10} /> GOOGLE DRIVE
                    </span>
                  )}
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Play size={18} color="white" fill="white" style={{ marginLeft: 2 }} />
                    </span>
                  </div>
                </div>
                <div style={{ padding: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="badge badge-primary" style={{ fontSize: 10 }}>{lec.subject_name}</span>
                    <span style={{ color: 'var(--text-faint)', fontSize: 11 }}>{lec.duration_minutes}m</span>
                  </div>
                  <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '0.96rem', marginBottom: 4 }}>{lec.title}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{lec.batch_name || 'All Batches'} • {lec.instructor_name || 'Faculty'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FULLSCREEN PW-STYLE LIVE CLASSROOM MODAL */}
      <AnimatePresence>
        {selectedClass && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#05050A', display: 'flex', flexDirection: 'column', padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottom: '1px solid rgba(255,255,255,0.1)', marginBottom: 12, gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <span className={`badge badge-${selectedClass.status === 'live' ? 'live' : selectedClass.status === 'completed' ? 'success' : 'warning'}`}>
                  {selectedClass.status === 'live' ? '● LIVE' : selectedClass.status === 'completed' ? 'ENDED' : 'WAITING ROOM'}
                </span>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ color: 'white', fontWeight: 800, fontSize: '1.05rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedClass.title}</h3>
                  <p style={{ color: '#94A3B8', fontSize: 12 }}>{selectedClass.batch_name} • {selectedClass.instructor_name || 'Ambition Faculty'} • {selectedClass.quality || '1080p'} HD</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <button
                  onClick={toggleHand}
                  style={{
                    background: handRaised ? '#F59E0B' : 'rgba(245,158,11,0.16)',
                    color: handRaised ? '#000' : '#FBBF24',
                    border: '1px solid rgba(245,158,11,0.4)',
                    padding: '8px 12px', borderRadius: 10, fontSize: 12, fontWeight: 800,
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                  }}
                >
                  <Hand size={14} /> {handRaised ? 'Hand Raised' : 'Raise Hand'}
                </button>
                <button
                  onClick={() => setTheaterMode(t => !t)}
                  style={{ background: 'rgba(255,255,255,0.1)', color: 'white', width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  title="Toggle Theater Mode"
                >
                  {theaterMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
                <button onClick={closeClassroom} style={{ background: 'rgba(255,255,255,0.1)', color: 'white', width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: theaterMode ? '1fr' : 'minmax(0, 1fr) 360px', gap: 14, minHeight: 0 }} className="classroom-grid">
              {/* Video / Jitsi Stage — STRICT PW RULE: Locked until Admin sets status='live'! */}
              <div style={{ background: '#000', borderRadius: 16, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)', minHeight: 340, display: 'flex', flexDirection: 'column' }}>
                {selectedClass.status !== 'live' ? (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 36, textAlign: 'center', background: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 100%)' }}>
                    <div style={{ width: 72, height: 72, borderRadius: '50%', background: selectedClass.status === 'completed' ? 'rgba(16,185,129,0.2)' : 'rgba(124,58,237,0.2)', border: `1px solid ${selectedClass.status === 'completed' ? 'rgba(16,185,129,0.4)' : 'rgba(124,58,237,0.4)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
                      {selectedClass.status === 'completed' ? <CheckCircle size={32} color="#10B981" /> : <Clock size={32} color="#A78BFA" />}
                    </div>
                    <span className={`badge badge-${selectedClass.status === 'completed' ? 'success' : 'warning'}`} style={{ marginBottom: 12 }}>
                      {selectedClass.status === 'completed' ? 'CLASS ENDED' : 'WAITING ROOM • NOT LIVE YET'}
                    </span>
                    <h3 style={{ color: 'white', fontWeight: 900, fontSize: '1.3rem', marginBottom: 8 }}>
                      {selectedClass.status === 'completed'
                        ? 'This Live Class Has Ended'
                        : 'Faculty Has Not Started the Live Class Yet'}
                    </h3>
                    <p style={{ color: '#94A3B8', fontSize: 13, maxWidth: 460, lineHeight: 1.7, marginBottom: 18 }}>
                      {selectedClass.status === 'completed'
                        ? 'Recording will appear in the Recorded Lectures Vault once uploaded to Google Drive.'
                        : 'Like Physics Wallah, you cannot enter or watch until Admin clicks "Go Live Now". Keep this screen open — it unlocks automatically within seconds!'}
                    </p>
                    {selectedClass.status === 'scheduled' && <LiveCountdown targetDate={selectedClass.scheduled_at} />}
                    {selectedClass.status === 'completed' && selectedClass.recording_url && (
                      <button
                        onClick={() => {
                          setSelectedRecording({ title: selectedClass.title, video_url: selectedClass.recording_url, subject_name: selectedClass.subject_name, is_drive_recording: true });
                          closeClassroom();
                        }}
                        className="btn-primary"
                        style={{ background: '#10B981', marginTop: 12 }}
                      >
                        <Play size={16} fill="white" /> Watch Recording
                      </button>
                    )}
                  </div>
                ) : canEmbedInIframe(selectedClass.meeting_url) ? (
                  <>
                    <iframe
                      src={getEmbedVideoUrl(selectedClass.meeting_url, {
                        displayName: profile?.name || 'Student',
                        isModerator: false,
                        autoplay: true,
                      })}
                      title={selectedClass.title}
                      style={{ width: '100%', flex: 1, minHeight: 320, border: 'none' }}
                      allow={isJitsiUrl(selectedClass.meeting_url)
                        ? 'camera; microphone; fullscreen; display-capture; autoplay'
                        : 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'}
                      allowFullScreen
                    />
                    {isDriveUrl(selectedClass.meeting_url) && (
                      <div style={{ padding: '8px 14px', background: '#111827', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ color: '#94A3B8', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <AlertTriangle size={12} color="#F59E0B" />
                          Showing 403 / no access? Faculty must set Drive file to &ldquo;Anyone with the link → Viewer&rdquo;.
                        </span>
                        <a
                          href={getExternalOpenUrl(selectedClass.meeting_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#10B981', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          Open in Drive <ExternalLink size={12} />
                        </a>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 36, textAlign: 'center', background: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 100%)' }}>
                    <div style={{ width: 68, height: 68, borderRadius: '50%', background: 'rgba(124,58,237,0.2)', border: '1px solid rgba(124,58,237,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                      <ExternalLink size={28} color="#A78BFA" />
                    </div>
                    <h3 style={{ color: 'white', fontWeight: 800, fontSize: '1.25rem', marginBottom: 8 }}>
                      {isExternalMeetingUrl(selectedClass.meeting_url)
                        ? 'External Live Classroom Ready'
                        : isDriveFolderUrl(selectedClass.meeting_url)
                        ? 'Google Drive Folder Link'
                        : 'Open Live Class Directly'}
                    </h3>
                    <p style={{ color: '#94A3B8', fontSize: 13, maxWidth: 440, lineHeight: 1.6, marginBottom: 22 }}>
                      {isExternalMeetingUrl(selectedClass.meeting_url)
                        ? 'Google Meet / Zoom blocks embedding inside iframes (which causes Google 403 errors). Click below to join the live video room cleanly while keeping Chat & Polls open here!'
                        : 'Google Drive folders cannot play inside a video player iframe. Click below to open the folder directly, or ask Faculty to link the specific video file share link.'}
                    </p>
                    <a
                      href={getExternalOpenUrl(selectedClass.meeting_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary"
                      style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)', padding: '13px 26px', fontSize: 15 }}
                    >
                      <Play size={17} fill="white" /> Join Class in New Tab <ExternalLink size={15} />
                    </a>
                  </div>
                )}
              </div>

              {/* Right Interactive Panel: Real-time Chat, Live Polls & Notes */}
              {!theaterMode && (
              <div style={{ background: '#0F172A', borderRadius: 16, border: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 320 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', background: '#1E293B', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <button onClick={() => setSideTab('chat')} style={{ padding: '12px 6px', fontSize: 12, fontWeight: 700, color: sideTab === 'chat' ? '#A78BFA' : '#94A3B8', borderBottom: sideTab === 'chat' ? '2px solid #7C3AED' : '2px solid transparent', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    <MessageSquare size={14} /> Chat
                  </button>
                  <button onClick={() => setSideTab('polls')} style={{ padding: '12px 6px', fontSize: 12, fontWeight: 700, color: sideTab === 'polls' ? '#A78BFA' : '#94A3B8', borderBottom: sideTab === 'polls' ? '2px solid #7C3AED' : '2px solid transparent', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    <BarChart2 size={14} /> Polls {activePollCount > 0 && <span style={{ background: '#EF4444', color: 'white', borderRadius: 100, padding: '1px 6px', fontSize: 10 }}>{activePollCount}</span>}
                  </button>
                  <button onClick={() => setSideTab('notes')} style={{ padding: '12px 6px', fontSize: 12, fontWeight: 700, color: sideTab === 'notes' ? '#10B981' : '#94A3B8', borderBottom: sideTab === 'notes' ? '2px solid #10B981' : '2px solid transparent', background: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                    <NotebookPen size={14} /> Notes
                  </button>
                </div>

                {sideTab === 'chat' ? (
                  <>
                    <div style={{ flex: 1, padding: 14, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {chatMessages.map(msg => (
                        <div key={msg.id} style={{ padding: '8px 11px', borderRadius: 10, background: msg.role === 'admin' ? 'rgba(245,158,11,0.14)' : 'rgba(255,255,255,0.05)', border: msg.role === 'admin' ? '1px solid rgba(245,158,11,0.35)' : '1px solid rgba(255,255,255,0.06)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                            <span style={{ color: msg.role === 'admin' ? '#FBBF24' : '#A78BFA', fontWeight: 700, fontSize: 11 }}>
                              {msg.user_name} {msg.role === 'admin' ? '★ FACULTY' : ''}
                            </span>
                            <span style={{ color: '#64748B', fontSize: 10 }}>{new Date(msg.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                          </div>
                          <p style={{ color: '#E2E8F0', fontSize: 13 }}>{msg.text}</p>
                        </div>
                      ))}
                    </div>
                    <div style={{ padding: '6px 12px', display: 'flex', gap: 6, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      {['🔥', '👍', '👏', '❤️', '❓'].map(em => (
                        <button key={em} type="button" onClick={() => sendReaction(em)} style={{ flex: 1, background: 'rgba(255,255,255,0.06)', borderRadius: 8, padding: '4px', fontSize: 14 }}>
                          {em}
                        </button>
                      ))}
                    </div>
                    <form onSubmit={handleSendMessage} style={{ padding: 12, borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', gap: 8 }}>
                      <input
                        type="text"
                        placeholder="Ask a doubt in live class..."
                        value={inputMsg}
                        onChange={e => setInputMsg(e.target.value)}
                        style={{ flex: 1, background: '#1E293B', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '9px 12px', color: 'white', fontSize: 13, outline: 'none' }}
                      />
                      <button type="submit" style={{ background: '#7C3AED', color: 'white', borderRadius: 10, padding: '9px 14px' }}>
                        <Send size={15} />
                      </button>
                    </form>
                  </>
                ) : sideTab === 'notes' ? (
                  <div style={{ flex: 1, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <p style={{ color: '#10B981', fontSize: 11, fontWeight: 800 }}>📝 Personal Class Notes (Auto-Saved)</p>
                    <textarea
                      value={classNote}
                      onChange={e => saveClassNote(e.target.value)}
                      placeholder="Write formulas, key points & doubts here while watching live class..."
                      style={{ flex: 1, width: '100%', background: '#1E293B', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, padding: 12, color: '#E2E8F0', fontSize: 13, resize: 'none', outline: 'none', lineHeight: 1.6 }}
                    />
                    <button onClick={downloadNotes} className="btn-primary" style={{ background: '#10B981', justifyContent: 'center', padding: '10px', fontSize: 12 }}>
                      <Download size={14} /> Download Notes (.txt)
                    </button>
                  </div>
                ) : (
                  <div style={{ flex: 1, padding: 14, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {polls.length === 0 ? (
                      <p style={{ color: '#64748B', fontSize: 13, textAlign: 'center', marginTop: 40 }}>No polls launched yet by faculty.</p>
                    ) : polls.map(poll => {
                      const total = poll.options.reduce((s, o) => s + o.votes, 0);
                      const myVote = profile?.id && poll.voters ? poll.voters[profile.id] : undefined;
                      return (
                        <div key={poll.id} style={{ padding: 14, borderRadius: 12, background: '#1E293B', border: poll.is_active ? '1px solid #7C3AED' : '1px solid rgba(255,255,255,0.08)' }}>
                          <span style={{ fontSize: 10, fontWeight: 800, color: poll.is_active ? '#EF4444' : '#94A3B8' }}>
                            {poll.is_active ? '● ACTIVE POLL' : 'POLL ENDED'}
                          </span>
                          <p style={{ color: 'white', fontWeight: 700, fontSize: 13, margin: '6px 0 10px' }}>{poll.question}</p>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {poll.options.map(opt => {
                              const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
                              const chosen = myVote === opt.label;
                              return (
                                <button
                                  key={opt.label}
                                  disabled={!poll.is_active}
                                  onClick={() => handleVote(poll.id, opt.label)}
                                  style={{
                                    position: 'relative', overflow: 'hidden', textAlign: 'left',
                                    padding: '8px 12px', borderRadius: 8, cursor: poll.is_active ? 'pointer' : 'default',
                                    background: 'rgba(255,255,255,0.05)',
                                    border: chosen ? '1.5px solid #10B981' : '1px solid rgba(255,255,255,0.1)',
                                    color: 'white', fontSize: 12,
                                  }}
                                >
                                  <div style={{ position: 'absolute', inset: 0, width: `${pct}%`, background: chosen ? 'rgba(16,185,129,0.25)' : 'rgba(124,58,237,0.22)' }} />
                                  <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between' }}>
                                    <span><strong>{opt.label}.</strong> {opt.text} {chosen && <CheckCircle size={12} style={{ display: 'inline', color: '#10B981' }} />}</span>
                                    <span>{pct}%</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              )}
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* RECORDED LECTURE / DRIVE PLAYER MODAL */}
      <AnimatePresence>
        {selectedRecording && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 1050, background: 'rgba(0,0,0,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setSelectedRecording(null)}>
            <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 980, background: '#0F172A', borderRadius: 20, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.12)' }}>
              <div style={{ padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {selectedRecording.is_drive_recording && <span className="badge badge-success"><HardDrive size={11} /> DRIVE</span>}
                  <div>
                    <p style={{ color: 'white', fontWeight: 800, fontSize: 15 }}>{selectedRecording.title}</p>
                    <p style={{ color: '#94A3B8', fontSize: 11 }}>{selectedRecording.subject_name || 'Recorded Lecture'}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedRecording(null)} style={{ background: 'rgba(255,255,255,0.1)', color: 'white', width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={18} />
                </button>
              </div>
              <div style={{ aspectRatio: '16/9', background: '#000', display: 'flex', flexDirection: 'column' }}>
                {isDirectVideoFile(selectedRecording.video_url) ? (
                  <>
                    <video ref={videoRef} src={selectedRecording.video_url} controls autoPlay style={{ width: '100%', flex: 1, minHeight: 260 }} />
                    <div style={{ padding: '8px 14px', background: '#111827', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                      <span style={{ color: '#94A3B8', fontSize: 11, fontWeight: 700 }}>Speed:</span>
                      {[0.75, 1, 1.25, 1.5, 2].map(sp => (
                        <button
                          key={sp}
                          onClick={() => {
                            setPlaybackSpeed(sp);
                            if (videoRef.current) videoRef.current.playbackRate = sp;
                          }}
                          style={{
                            padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                            background: playbackSpeed === sp ? '#7C3AED' : 'rgba(255,255,255,0.08)',
                            color: 'white',
                          }}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </>
                ) : canEmbedInIframe(selectedRecording.video_url) ? (
                  <>
                    <iframe
                      src={getEmbedVideoUrl(selectedRecording.video_url, { autoplay: true })}
                      title={selectedRecording.title}
                      style={{ width: '100%', flex: 1, border: 'none' }}
                      allow="autoplay; fullscreen"
                      allowFullScreen
                    />
                    {isDriveUrl(selectedRecording.video_url) && (
                      <div style={{ padding: '8px 14px', background: '#111827', borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ color: '#94A3B8', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <AlertTriangle size={12} color="#F59E0B" />
                          403 / No Access? Set Drive file sharing to &ldquo;Anyone with the link → Viewer&rdquo;.
                        </span>
                        <a
                          href={getExternalOpenUrl(selectedRecording.video_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: '#10B981', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        >
                          Open in Drive <ExternalLink size={12} />
                        </a>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 30, textAlign: 'center' }}>
                    <p style={{ color: '#E2E8F0', fontWeight: 700, marginBottom: 8 }}>This link cannot play inside the embedded player.</p>
                    <a href={getExternalOpenUrl(selectedRecording.video_url)} target="_blank" rel="noopener noreferrer" className="btn-primary">
                      Open Video in New Tab <ExternalLink size={14} />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LiveClassesPage;
