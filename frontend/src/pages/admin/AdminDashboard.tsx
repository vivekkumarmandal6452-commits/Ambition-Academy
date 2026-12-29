import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  Users, BookOpen, Video, TrendingUp, Zap, BarChart2,
  Image as ImageIcon, Plus, FileText, HelpCircle, Radio,
  HardDrive, ExternalLink, Megaphone, Layers, TestTube, ShieldCheck, ArrowRight, AlertTriangle,
} from 'lucide-react';
import { adminService } from '../../services';
import AdminLayout from './AdminLayout';
import { DRIVE_FOLDER_URL } from '../../utils/media';

const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Admin Command Center | Ambition Academy';
    const load = () => adminService.getDashboard().then(setData).finally(() => setLoading(false));
    load();
    const timer = window.setInterval(load, 15000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const stats = data?.stats;
  const driveStatus = data?.drive_status;

  const statCards = [
    { label: 'Total Revenue', value: `₹${(stats?.total_revenue || 0).toLocaleString('en-IN')}`, icon: TrendingUp, color: '#10B981', sub: 'All paid enrollments' },
    { label: 'Total Students', value: stats?.total_students || 0, icon: Users, color: '#7C3AED', sub: 'Registered learners' },
    { label: 'Active Batches', value: stats?.total_batches || 0, icon: BookOpen, color: '#3B82F6', sub: 'Courses live' },
    { label: 'Recorded Lectures', value: stats?.total_lectures || 0, icon: Video, color: '#8B5CF6', sub: 'Drive & Video Vault' },
    { label: 'Live Now', value: stats?.live_classes || 0, icon: Radio, color: '#EF4444', sub: 'Active streams' },
    { label: 'Pending Doubts', value: stats?.pending_doubts || 0, icon: HelpCircle, color: '#F59E0B', sub: 'Awaiting reply' },
  ];

  const quickActions = [
    { label: 'Go Live Studio', desc: 'Stream, Poll & Record', href: '/admin/live-studio', icon: Radio, color: '#EF4444', bg: 'rgba(239,68,68,0.14)' },
    { label: 'Schedule Class', desc: 'Jitsi / YouTube / Zoom', href: '/admin/classes', icon: Zap, color: '#F97316', bg: 'rgba(249,115,22,0.14)' },
    { label: 'Recorded Lectures', desc: 'Publish Drive Videos', href: '/admin/lectures', icon: Video, color: '#10B981', bg: 'rgba(16,185,129,0.14)' },
    { label: 'Create Batch', desc: 'New JEE / NEET Course', href: '/admin/batches', icon: Plus, color: '#7C3AED', bg: 'rgba(124,58,237,0.14)' },
    { label: 'Subjects & Chapters', desc: 'Organize Syllabus', href: '/admin/subjects', icon: Layers, color: '#3B82F6', bg: 'rgba(59,130,246,0.14)' },
    { label: 'Study Notes / PDF', desc: 'Upload Material', href: '/admin/study-material', icon: FileText, color: '#06B6D4', bg: 'rgba(6,182,212,0.14)' },
    { label: 'DPP & Tests', desc: 'Practice & Mocks', href: '/admin/tests', icon: TestTube, color: '#EAB308', bg: 'rgba(234,179,8,0.14)' },
    { label: 'Answer Doubts', desc: 'Student Q&A Queue', href: '/admin/doubts', icon: HelpCircle, color: '#EC4899', bg: 'rgba(236,72,153,0.14)' },
    { label: 'Announcements', desc: 'Broadcast Notices', href: '/admin/announcements', icon: Megaphone, color: '#8B5CF6', bg: 'rgba(139,92,246,0.14)' },
    { label: 'Campus Gallery', desc: 'Event Photos', href: '/admin/gallery', icon: ImageIcon, color: '#A855F7', bg: 'rgba(168,85,247,0.14)' },
  ];

  return (
    <AdminLayout>
      <div style={{ padding: '24px 28px', maxWidth: 1360, margin: '0 auto' }}>
        {/* Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            borderRadius: 24,
            padding: '28px 32px',
            marginBottom: 26,
            background: 'linear-gradient(135deg, rgba(124,58,237,0.2) 0%, rgba(59,130,246,0.12) 55%, rgba(239,68,68,0.14) 100%)',
            border: '1px solid rgba(124,58,237,0.32)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexWrap: 'wrap', gap: 20,
          }}
        >
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '4px 12px', borderRadius: 100, background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.3)', marginBottom: 10 }}>
              <ShieldCheck size={13} color="#10B981" />
              <span style={{ color: '#10B981', fontSize: 11, fontWeight: 800, letterSpacing: '0.06em' }}>FULL MASTER ACCESS • ROLE ISOLATED</span>
            </div>
            <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.9rem', lineHeight: 1.15, marginBottom: 6 }}>
              Ambition Command Center
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 14, maxWidth: 560 }}>
              Run HD live classes, record sessions directly to Google Drive, manage batches, answer doubts, and control the entire platform.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/admin/live-studio" className="btn-primary" style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)', boxShadow: '0 8px 24px rgba(239,68,68,0.35)' }}>
              <Radio size={17} /> Launch Live Studio
            </Link>
            <a
              href={driveStatus?.folder_url || DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary"
            >
              <HardDrive size={16} color="#10B981" /> Open Drive Vault <ExternalLink size={14} />
            </a>
          </div>
        </motion.div>

        {/* Ephemeral Storage Notice on Vercel without Supabase */}
        {data?.storage_mode === 'ephemeral_memory' && (
          <div className="card" style={{ padding: '14px 18px', marginBottom: 20, display: 'flex', gap: 12, alignItems: 'flex-start', borderLeft: '4px solid #F59E0B', background: 'rgba(245,158,11,0.08)' }}>
            <AlertTriangle size={18} color="#F59E0B" style={{ flexShrink: 0, marginTop: 2 }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 12.5, lineHeight: 1.55, margin: 0 }}>
              <strong style={{ color: '#F59E0B' }}>Database not connected on Vercel:</strong> Add <code>SUPABASE_URL</code> &amp; <code>SUPABASE_SERVICE_ROLE_KEY</code> in Vercel → Settings → Environment Variables, otherwise Vercel serverless restarts can clear student logins, batches, and classes (logout itself never deletes them).
            </p>
          </div>
        )}

        {/* Stats Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 16, marginBottom: 28 }}>
          {statCards.map((stat, i) => (
            <motion.div
              key={stat.label}
              className="card"
              style={{ padding: 20 }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div style={{ width: 42, height: 42, borderRadius: 12, background: `${stat.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <stat.icon size={20} style={{ color: stat.color }} />
                </div>
                <span style={{ fontSize: 10, fontWeight: 700, color: stat.color, background: `${stat.color}18`, padding: '3px 8px', borderRadius: 100 }}>
                  {stat.sub}
                </span>
              </div>
              {loading ? (
                <div className="skeleton" style={{ height: 32, width: 88, borderRadius: 6 }} />
              ) : (
                <p style={{ fontSize: '1.85rem', fontWeight: 900, color: 'var(--text)', fontFamily: 'var(--font-display)', lineHeight: 1 }}>
                  {typeof stat.value === 'number' ? stat.value.toLocaleString('en-IN') : stat.value}
                </p>
              )}
              <p style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 600, marginTop: 6 }}>{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Google Drive Vault Banner */}
        <div className="card" style={{ padding: 20, marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, borderLeft: '4px solid #10B981' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 46, height: 46, borderRadius: 12, background: 'rgba(16,185,129,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <HardDrive size={22} color="#10B981" />
            </div>
            <div>
              <p style={{ color: 'var(--text)', fontWeight: 800, fontSize: 15 }}>
                Google Drive Recording Vault Connected
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                Folder ID: <code style={{ color: '#10B981' }}>{driveStatus?.folder_id || '1Akh9KQk__3RSzBIGB8zL9u5P2bOBM43I'}</code> • Mode:{' '}
                <strong style={{ color: driveStatus?.configured ? '#10B981' : '#F59E0B' }}>
                  {driveStatus?.configured ? 'Direct Auto-Upload Enabled' : 'Record + Download + Paste Drive Link Ready'}
                </strong>
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Link to="/admin/settings" className="btn-secondary" style={{ padding: '9px 14px', fontSize: 13 }}>
              Configure API
            </Link>
            <Link to="/admin/live-studio" className="btn-primary" style={{ padding: '9px 14px', fontSize: 13 }}>
              Record Class <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Quick Actions Matrix */}
        <div style={{ marginBottom: 28 }}>
          <h2 style={{ color: 'var(--text)', fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-display)', marginBottom: 14 }}>
            Master Admin Quick Actions
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: 12 }}>
            {quickActions.map(action => (
              <Link
                key={action.label}
                to={action.href}
                className="card"
                style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none' }}
              >
                <div style={{ width: 40, height: 40, borderRadius: 11, background: action.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <action.icon size={19} style={{ color: action.color }} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ color: 'var(--text)', fontSize: 13, fontWeight: 700 }}>{action.label}</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{action.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Lower Split Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
          {/* Upcoming & Live Classes */}
          <div className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1rem' }}>Live & Upcoming Classes</h3>
              <Link to="/admin/classes" style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 700 }}>Manage All →</Link>
            </div>
            {(data?.upcoming_classes || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No live classes scheduled yet.</p>
            ) : (
              (data?.upcoming_classes || []).map((cls: any) => (
                <div key={cls.id} style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--card-raised)', border: cls.status === 'live' ? '1px solid rgba(239,68,68,0.45)' : '1px solid var(--border)', marginBottom: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ color: cls.status === 'live' ? '#EF4444' : 'var(--primary-light)', fontSize: 11, fontWeight: 800 }}>
                      {cls.status === 'live' ? '● LIVE NOW' : 'SCHEDULED'}
                    </span>
                    <span style={{ color: 'var(--text-faint)', fontSize: 11 }}>{cls.platform?.toUpperCase() || 'JITSI'} • {cls.quality || '1080p'}</span>
                  </div>
                  <p style={{ color: 'var(--text)', fontSize: 13, fontWeight: 700 }}>{cls.title}</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 2 }}>{cls.batch_name || 'All Batches'} • {cls.subject_name || 'General'}</p>
                </div>
              ))
            )}
          </div>

          {/* Recent Recordings */}
          <div className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1rem' }}>Recent Recorded Lectures</h3>
              <Link to="/admin/lectures" style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 700 }}>Library →</Link>
            </div>
            {(data?.recent_recordings || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No recordings published yet.</p>
            ) : (
              (data?.recent_recordings || []).map((rec: any) => (
                <div key={rec.id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 42, height: 42, borderRadius: 10, background: rec.is_drive_recording ? 'rgba(16,185,129,0.16)' : 'rgba(124,58,237,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {rec.is_drive_recording ? <HardDrive size={18} color="#10B981" /> : <Video size={18} color="var(--primary-light)" />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: 'var(--text)', fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rec.title}</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{rec.subject_name} • {rec.duration_minutes}m {rec.is_drive_recording ? '• Google Drive' : ''}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Recent Students */}
          <div className="card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1rem' }}>Recent Students</h3>
              <Link to="/admin/users" style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 700 }}>All Users →</Link>
            </div>
            {(data?.recent_students || []).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No students registered yet.</p>
            ) : (
              (data?.recent_students || []).map((student: any) => (
                <div key={student.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--grad-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: 'white', fontWeight: 800, flexShrink: 0 }}>
                    {(student.name || 'S')[0].toUpperCase()}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ color: 'var(--text)', fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{student.name || 'Student'}</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{student.email}</p>
                  </div>
                  <span style={{ color: 'var(--text-faint)', fontSize: 10 }}>
                    {student.created_at ? new Date(student.created_at).toLocaleDateString('en-IN') : ''}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminDashboard;
