import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BookOpen, Zap, Video, FileText, TestTube, HelpCircle,
  Bell, ArrowRight, Play, Sparkles, Radio, Megaphone, HardDrive,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { enrollmentService, classService } from '../../services';
import api from '../../services/api';
import { Enrollment, LiveClass } from '../../types';
import { ProgressBar } from '../../components/ui';

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const StudentDashboard: React.FC = () => {
  const { profile } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [recordings, setRecordings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Student Portal | Ambition Academy';
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const [enrollRes, classRes, annoRes, lecRes] = await Promise.allSettled([
        enrollmentService.getMyEnrollments(),
        classService.getAll(),
        api.get('/api/content/announcements'),
        api.get('/api/content/lectures'),
      ]);

      if (enrollRes.status === 'fulfilled') setEnrollments(enrollRes.value || []);
      if (classRes.status === 'fulfilled') setClasses(classRes.value?.data || []);
      if (annoRes.status === 'fulfilled') setAnnouncements(annoRes.value.data?.data || []);
      if (lecRes.status === 'fulfilled') setRecordings(lecRes.value.data?.data || []);
    } finally {
      setLoading(false);
    }
  };

  const liveClasses = classes.filter(c => c.status === 'live');
  const upcomingClasses = classes.filter(c => c.status === 'scheduled').slice(0, 4);

  const studyPills = [
    { label: 'Live Classes', href: '/student/classes', icon: Radio, color: '#EF4444' },
    { label: 'Drive Recordings', href: '/student/lectures', icon: Video, color: '#10B981' },
    { label: 'My Batches', href: '/student/batches', icon: BookOpen, color: '#7C3AED' },
    { label: 'Study Notes', href: '/student/study-material', icon: FileText, color: '#3B82F6' },
    { label: 'Tests & DPPs', href: '/student/tests', icon: TestTube, color: '#F59E0B' },
    { label: 'Doubt Engine', href: '/student/doubts', icon: HelpCircle, color: '#EC4899' },
    { label: 'AI Sarthi', href: '/student/ai/study-plan', icon: Sparkles, color: '#A855F7' },
  ];

  return (
    <div style={{ padding: '24px 28px', maxWidth: 1240, margin: '0 auto' }}>
      {/* PW-Style Hero Greeting */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          borderRadius: 24,
          padding: '28px 32px',
          marginBottom: 24,
          background: 'linear-gradient(135deg, rgba(124,58,237,0.22) 0%, rgba(59,130,246,0.12) 100%)',
          border: '1px solid rgba(124,58,237,0.32)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16,
        }}
      >
        <div>
          <span className="badge badge-primary" style={{ marginBottom: 10 }}>AMBITION STUDENT HUB</span>
          <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.85rem', marginBottom: 4 }}>
            {getGreeting()}, {profile?.name?.split(' ')[0] || 'Champion'} 👋
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Stay consistent today — attend live classes, solve DPPs, and clear doubts in real-time.
          </p>
        </div>
        <Link to="/student/classes" className="btn-primary" style={{ background: liveClasses.length > 0 ? '#EF4444' : undefined }}>
          <Zap size={16} /> {liveClasses.length > 0 ? `Join ${liveClasses.length} Live Class` : 'Explore Classes'}
        </Link>
      </motion.div>

      {/* Quick Study Pills (PW-style) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 12, marginBottom: 26 }}>
        {studyPills.map(p => (
          <Link key={p.label} to={p.href} className="card" style={{ padding: '14px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center', textDecoration: 'none' }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: `${p.color}1E`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <p.icon size={19} style={{ color: p.color }} />
            </div>
            <span style={{ color: 'var(--text)', fontSize: 12, fontWeight: 700 }}>{p.label}</span>
          </Link>
        ))}
      </div>

      {/* Live Now Banner */}
      {liveClasses.length > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{
            padding: '20px 24px', borderRadius: 20, marginBottom: 26,
            background: 'linear-gradient(135deg, rgba(239,68,68,0.18), rgba(124,58,237,0.12))',
            border: '2px solid rgba(239,68,68,0.6)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="live-dot" />
              <span style={{ color: '#EF4444', fontSize: 11, fontWeight: 900, letterSpacing: '0.06em' }}>LIVE RIGHT NOW</span>
            </div>
            <h2 style={{ color: 'var(--text)', fontSize: '1.2rem', fontWeight: 800 }}>{liveClasses[0].title}</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{liveClasses[0].batch_name} • {liveClasses[0].instructor_name}</p>
          </div>
          <Link to={`/student/classes?classId=${liveClasses[0].id}`} className="btn-primary" style={{ background: '#EF4444', padding: '11px 22px' }}>
            <Play size={16} fill="white" /> Join Classroom
          </Link>
        </motion.div>
      )}

      {/* Main Content */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 22 }}>
        {/* My Batches */}
        <div className="card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.05rem' }}>My Enrolled Batches</h2>
            <Link to="/student/batches" style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>View all <ArrowRight size={13} /></Link>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 100, borderRadius: 12 }} />
          ) : enrollments.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px 10px' }}>
              <BookOpen size={30} color="var(--primary-light)" style={{ margin: '0 auto 8px' }} />
              <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>Explore our batches to start structured preparation.</p>
              <Link to="/batches" className="btn-primary" style={{ padding: '8px 16px', fontSize: 12 }}>Browse Batches</Link>
            </div>
          ) : enrollments.slice(0, 3).map(e => {
            const b = e.batch || e.batches;
            return (
              <Link key={e.id} to={`/student/batch/${e.batch_id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, background: 'var(--card-raised)', marginBottom: 10, textDecoration: 'none' }}>
                <div style={{ width: 42, height: 42, borderRadius: 10, background: 'var(--grad-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <BookOpen size={18} color="white" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: 'var(--text)', fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b?.title || 'Batch'}</p>
                  <ProgressBar value={0} max={100} className="mt-2" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Upcoming Classes */}
        <div className="card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.05rem' }}>Upcoming Live Schedule</h2>
            <Link to="/student/classes" style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 700 }}>All →</Link>
          </div>
          {upcomingClasses.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No upcoming classes right now. Check recordings!</p>
          ) : upcomingClasses.map(cls => (
            <div key={cls.id} style={{ padding: 12, borderRadius: 12, background: 'var(--card-raised)', marginBottom: 10, border: '1px solid var(--border)' }}>
              <span style={{ color: 'var(--primary-light)', fontSize: 10, fontWeight: 800 }}>{cls.subject_name} • {cls.quality || '1080p'}</span>
              <p style={{ color: 'var(--text)', fontWeight: 700, fontSize: 13, margin: '2px 0' }}>{cls.title}</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{new Date(cls.scheduled_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            </div>
          ))}
        </div>

        {/* Latest Recordings & Announcements */}
        <div className="card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.05rem' }}>Notice Board &amp; Recordings</h2>
            <Link to="/student/lectures" style={{ color: '#10B981', fontSize: 12, fontWeight: 700 }}>Vault →</Link>
          </div>
          {announcements.slice(0, 2).map(a => (
            <div key={a.id} style={{ padding: 12, borderRadius: 12, background: 'rgba(124,58,237,0.09)', border: '1px solid rgba(124,58,237,0.22)', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--primary-light)', fontSize: 10, fontWeight: 800, marginBottom: 3 }}>
                <Megaphone size={11} /> ANNOUNCEMENT
              </div>
              <p style={{ color: 'var(--text)', fontWeight: 700, fontSize: 13 }}>{a.title}</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 2 }}>{a.content}</p>
            </div>
          ))}
          {recordings.slice(0, 2).map(r => (
            <Link key={r.id} to="/student/lectures" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid var(--border)', textDecoration: 'none' }}>
              <div style={{ width: 36, height: 36, borderRadius: 9, background: 'rgba(16,185,129,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {r.is_drive_recording ? <HardDrive size={16} color="#10B981" /> : <Play size={15} color="#10B981" />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ color: 'var(--text)', fontWeight: 700, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 10 }}>{r.subject_name} • {r.duration_minutes}m</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
