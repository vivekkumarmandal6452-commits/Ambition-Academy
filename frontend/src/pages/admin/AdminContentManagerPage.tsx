import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus, Video, Zap, FileText, BookOpen, Trash2, X, ExternalLink,
  Calendar, Radio, HardDrive, Link2, Play,
} from 'lucide-react';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { Spinner } from '../../components/ui';
import { DRIVE_FOLDER_URL, getEmbedVideoUrl } from '../../utils/media';

interface Props {
  defaultTab?: 'classes' | 'lectures' | 'notes' | 'dpp';
}

const AdminContentManagerPage: React.FC<Props> = ({ defaultTab = 'classes' }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'classes' | 'lectures' | 'notes' | 'dpp'>(defaultTab);
  const [batches, setBatches] = useState<{ id: string; title: string }[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [lectures, setLectures] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [dpps, setDpps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Modal
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Drive Recording Modal
  const [recordingModalClass, setRecordingModalClass] = useState<any | null>(null);
  const [driveUrlInput, setDriveUrlInput] = useState('');

  // Preview Modal
  const [previewVideo, setPreviewVideo] = useState<{ title: string; url: string } | null>(null);

  // Forms
  const [classForm, setClassForm] = useState({
    title: '', platform: 'jitsi', meeting_url: '', scheduled_at: '',
    duration_minutes: 60, subject_name: 'Physics', batch_id: '', batch_name: 'Free Open Class',
    instructor_name: '', quality: '1080p',
  });
  const [lectureForm, setLectureForm] = useState({
    title: '', video_url: '', thumbnail_url: '', duration_minutes: 45,
    subject_name: 'Physics', batch_name: 'Free Open Class', chapter_title: '', description: '',
  });
  const [notesForm, setNotesForm] = useState({
    title: '', file_url: '', type: 'PDF Notes', subject_name: 'Physics', batch_name: 'All Batches',
  });
  const [dppForm, setDppForm] = useState({
    title: '', kind: 'dpp', subject_name: 'Physics', batch_name: 'Free Open Class',
    total_questions: 15, duration_minutes: 30, pdf_url: '', description: '',
  });

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    document.title = 'Content Manager | Ambition Academy Admin';
    api.get('/api/admin/batches').then(({ data }) => setBatches(data?.data || [])).catch(() => {});
    fetchContent();
  }, [activeTab]);

  // If Admin clicked "+ Live Class" on a specific batch card, auto-open modal pre-filled!
  useEffect(() => {
    const bId = searchParams.get('batchId');
    const bName = searchParams.get('batchName');
    if (bId || bName) {
      setActiveTab('classes');
      setClassForm(p => ({ ...p, batch_id: bId || '', batch_name: bName || 'Free Open Class' }));
      setShowModal(true);
      searchParams.delete('batchId');
      searchParams.delete('batchName');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams]);

  const fetchContent = async () => {
    setLoading(true);
    try {
      if (activeTab === 'classes') {
        const { data } = await api.get('/api/classes');
        setClasses(data?.data || []);
      } else if (activeTab === 'lectures') {
        const { data } = await api.get('/api/admin/lectures');
        setLectures(data?.data || []);
      } else if (activeTab === 'notes') {
        const { data } = await api.get('/api/admin/study-materials');
        setMaterials(data?.data || []);
      } else if (activeTab === 'dpp') {
        const { data } = await api.get('/api/admin/tests');
        setDpps(data?.data || []);
      }
    } catch {
      toast.error('Failed to load content');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (activeTab === 'classes') {
        const { data } = await api.post('/api/admin/classes', {
          ...classForm,
          scheduled_at: classForm.scheduled_at ? new Date(classForm.scheduled_at).toISOString() : new Date().toISOString(),
        });
        if (data?.data) setClasses(prev => [data.data, ...prev]);
        toast.success('Live class scheduled!');
        setClassForm(p => ({ ...p, title: '', meeting_url: '', scheduled_at: '' }));
      } else if (activeTab === 'lectures') {
        const { data } = await api.post('/api/admin/lectures', lectureForm);
        if (data?.data) setLectures(prev => [data.data, ...prev]);
        toast.success('Recorded lecture published!');
        setLectureForm(p => ({ ...p, title: '', video_url: '', thumbnail_url: '', chapter_title: '', description: '' }));
      } else if (activeTab === 'notes') {
        const { data } = await api.post('/api/admin/study-materials', notesForm);
        if (data?.data) setMaterials(prev => [data.data, ...prev]);
        toast.success('Study notes published!');
        setNotesForm(p => ({ ...p, title: '', file_url: '' }));
      } else if (activeTab === 'dpp') {
        const { data } = await api.post('/api/admin/tests', dppForm);
        if (data?.data) setDpps(prev => [data.data, ...prev]);
        toast.success(`${dppForm.kind === 'test' ? 'Mock Test' : 'DPP'} created!`);
        setDppForm(p => ({ ...p, title: '', pdf_url: '', description: '' }));
      }
      setShowModal(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAttachDriveRecording = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordingModalClass || !driveUrlInput.trim()) return;
    if (/drive\.google\.com\/drive\/folders\//i.test(driveUrlInput.trim())) {
      toast.error('Folder link video ki tarah play nahi hota — video file par Share → "Anyone with the link (Viewer)" → Copy link paste karo!');
      return;
    }
    try {
      const { data } = await api.post('/api/drive/link-recording', {
        drive_url: driveUrlInput.trim(),
        class_id: recordingModalClass.id,
        title: recordingModalClass.title,
        subject_name: recordingModalClass.subject_name,
        batch_name: recordingModalClass.batch_name,
        duration_minutes: recordingModalClass.duration_minutes,
        publish_lecture: true,
      });
      if (data?.data?.updated_class) {
        setClasses(prev => prev.map(c => c.id === recordingModalClass.id ? data.data.updated_class : c));
      }
      toast.success('Drive recording linked & published to Lecture Library!');
      setRecordingModalClass(null);
      setDriveUrlInput('');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to link Drive URL');
    }
  };

  return (
    <AdminLayout>
      <div style={{ padding: '24px 28px', maxWidth: 1360, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 14 }}>
          <div>
            <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.65rem', marginBottom: 4 }}>
              Academic Content Manager
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
              Manage live classes, Google Drive recordings, study PDFs, DPPs & mock tests — synced in real-time to students.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {activeTab === 'classes' && (
              <Link to="/admin/live-studio" className="btn-secondary" style={{ borderColor: 'rgba(239,68,68,0.4)', color: '#EF4444' }}>
                <Radio size={15} /> Open Live Studio
              </Link>
            )}
            <a href={DRIVE_FOLDER_URL} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ color: '#10B981', borderColor: 'rgba(16,185,129,0.35)' }}>
              <HardDrive size={15} /> Drive Vault
            </a>
            <button onClick={() => setShowModal(true)} className="btn-primary">
              <Plus size={16} /> Add {activeTab === 'classes' ? 'Live Class' : activeTab === 'lectures' ? 'Lecture' : activeTab === 'notes' ? 'Notes / PDF' : 'DPP / Test'}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 10, borderBottom: '1px solid var(--border)', paddingBottom: 14, marginBottom: 24, overflowX: 'auto' }}>
          {[
            { id: 'classes', label: 'Live Classes', icon: Zap, color: '#EF4444' },
            { id: 'lectures', label: 'Recorded Lectures (Drive)', icon: Video, color: '#10B981' },
            { id: 'notes', label: 'Study Notes & PDFs', icon: FileText, color: '#3B82F6' },
            { id: 'dpp', label: 'DPPs & Test Series', icon: BookOpen, color: '#F59E0B' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '10px 18px', borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                background: activeTab === tab.id ? 'var(--card-raised)' : 'transparent',
                color: activeTab === tab.id ? 'var(--text)' : 'var(--text-muted)',
                border: activeTab === tab.id ? '1.5px solid var(--primary)' : '1px solid transparent',
                whiteSpace: 'nowrap',
              }}
            >
              <tab.icon size={16} style={{ color: tab.color }} /> {tab.label}
            </button>
          ))}
        </div>

        {/* Listing Grid */}
        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 18 }}>
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 180, borderRadius: 16 }} />)}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 18 }}>
            {activeTab === 'classes' && classes.length === 0 && (
              <div className="card" style={{ gridColumn: '1 / -1', padding: 48, textAlign: 'center' }}>
                <Zap size={40} color="var(--primary-light)" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ color: 'var(--text)', fontWeight: 800, marginBottom: 6 }}>No Live Classes Yet</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 16 }}>
                  Click &ldquo;Add Live Class&rdquo; or open Live Studio to create your first real class (free for students!).
                </p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button onClick={() => setShowModal(true)} className="btn-primary"><Plus size={15} /> Add First Live Class</button>
                  <Link to="/admin/live-studio" className="btn-secondary"><Radio size={15} /> Open Live Studio</Link>
                </div>
              </div>
            )}
            {activeTab === 'lectures' && lectures.length === 0 && (
              <div className="card" style={{ gridColumn: '1 / -1', padding: 48, textAlign: 'center' }}>
                <Video size={40} color="#10B981" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ color: 'var(--text)', fontWeight: 800, marginBottom: 6 }}>No Recorded Lectures Yet</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Record in Live Studio or click &ldquo;Add Lecture&rdquo; to publish a Google Drive / YouTube video.</p>
              </div>
            )}
            {activeTab === 'notes' && materials.length === 0 && (
              <div className="card" style={{ gridColumn: '1 / -1', padding: 48, textAlign: 'center' }}>
                <FileText size={40} color="#3B82F6" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ color: 'var(--text)', fontWeight: 800, marginBottom: 6 }}>No Study Notes Yet</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Upload PDFs or Google Drive note links for your students.</p>
              </div>
            )}
            {activeTab === 'dpp' && dpps.length === 0 && (
              <div className="card" style={{ gridColumn: '1 / -1', padding: 48, textAlign: 'center' }}>
                <BookOpen size={40} color="#F59E0B" style={{ margin: '0 auto 12px' }} />
                <h3 style={{ color: 'var(--text)', fontWeight: 800, marginBottom: 6 }}>No DPPs or Tests Yet</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Create your first real DPP practice set or Mock Test.</p>
              </div>
            )}
            {activeTab === 'classes' && classes.map(cls => (
              <div key={cls.id} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', border: cls.status === 'live' ? '1.5px solid #EF4444' : '1px solid var(--border)' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className={`badge badge-${cls.status === 'live' ? 'live' : cls.status === 'completed' ? 'success' : 'primary'}`}>
                      {cls.status === 'live' ? '● LIVE NOW' : cls.status === 'completed' ? 'COMPLETED' : 'SCHEDULED'}
                    </span>
                    <span style={{ color: 'var(--text-faint)', fontSize: 11, fontWeight: 700 }}>
                      {(cls.platform || 'jitsi').toUpperCase()} • {cls.quality || '1080p'}
                    </span>
                  </div>
                  <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1rem', marginBottom: 6 }}>{cls.title}</h3>
                  <p style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    {cls.subject_name || 'General'} • {cls.batch_name || 'All Batches'}
                  </p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Calendar size={13} /> {new Date(cls.scheduled_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })} ({cls.duration_minutes}m)
                  </p>
                  {cls.recording_url && (
                    <button
                      onClick={() => setPreviewVideo({ title: cls.title, url: cls.recording_url })}
                      style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: '#10B981', background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.3)', padding: '5px 10px', borderRadius: 8, cursor: 'pointer' }}
                    >
                      <Play size={12} /> Watch Drive Recording
                    </button>
                  )}
                </div>
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {cls.status !== 'live' ? (
                      <button
                        onClick={async () => {
                          await api.put(`/api/admin/classes/${cls.id}`, { status: 'live' });
                          setClasses(p => p.map(c => c.id === cls.id ? { ...c, status: 'live' } : c));
                          toast.success('Class is now LIVE! Click "Start Teaching" to open classroom.');
                        }}
                        style={{ background: '#EF4444', color: 'white', borderRadius: 8, padding: '6px 10px', fontSize: 11, fontWeight: 700 }}
                      >
                        Go Live
                      </button>
                    ) : (
                      <>
                        <Link
                          to={`/admin/live-studio?classId=${cls.id}`}
                          style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)', color: 'white', borderRadius: 8, padding: '6px 11px', fontSize: 11, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}
                        >
                          <Radio size={12} /> Start Teaching
                        </Link>
                        <button
                          onClick={async () => {
                            await api.put(`/api/admin/classes/${cls.id}`, { status: 'completed' });
                            setClasses(p => p.map(c => c.id === cls.id ? { ...c, status: 'completed' } : c));
                            toast.success('Class ended');
                          }}
                          style={{ background: 'var(--card-raised)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', fontSize: 11, fontWeight: 700 }}
                        >
                          End
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => { setRecordingModalClass(cls); setDriveUrlInput(cls.drive_view_url || cls.recording_url || ''); }}
                      style={{ background: 'rgba(16,185,129,0.14)', color: '#10B981', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 8, padding: '6px 10px', fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <Link2 size={12} /> Drive Link
                    </button>
                  </div>
                  <button
                    onClick={async () => {
                      await api.delete(`/api/admin/classes/${cls.id}`);
                      setClasses(p => p.filter(c => c.id !== cls.id));
                      toast.success('Class deleted');
                    }}
                    style={{ color: '#EF4444', background: 'none', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}

            {activeTab === 'lectures' && lectures.map(lec => (
              <div key={lec.id} className="card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative', height: 155, background: '#000' }}>
                  <img src={lec.thumbnail_url || 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=600&q=80'} alt={lec.title} style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.85 }} />
                  {lec.is_drive_recording && (
                    <span style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(16,185,129,0.92)', color: 'white', fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <HardDrive size={11} /> GOOGLE DRIVE
                    </span>
                  )}
                  <button
                    onClick={() => setPreviewVideo({ title: lec.title, url: lec.video_url })}
                    style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <span style={{ width: 46, height: 46, borderRadius: '50%', background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 20px rgba(124,58,237,0.6)' }}>
                      <Play size={18} color="white" fill="white" style={{ marginLeft: 2 }} />
                    </span>
                  </button>
                </div>
                <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <span className="badge badge-primary" style={{ fontSize: 10, marginBottom: 6 }}>{lec.subject_name}</span>
                    <h3 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '0.96rem', marginBottom: 4 }}>{lec.title}</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{lec.batch_name || 'All Batches'}</p>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, marginTop: 12, borderTop: '1px solid var(--border)' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{lec.duration_minutes} mins</span>
                    <button
                      onClick={async () => {
                        await api.delete(`/api/admin/lectures/${lec.id}`);
                        setLectures(p => p.filter(l => l.id !== lec.id));
                        toast.success('Lecture deleted');
                      }}
                      style={{ color: '#EF4444', background: 'none', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {activeTab === 'notes' && materials.map(mat => (
              <div key={mat.id} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span className="badge badge-info" style={{ fontSize: 10 }}>{mat.type}</span>
                    <span style={{ color: 'var(--primary-light)', fontSize: 11, fontWeight: 700 }}>{mat.subject_name}</span>
                  </div>
                  <h3 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '0.98rem', marginBottom: 6 }}>{mat.title}</h3>
                  <p style={{ color: 'var(--text-faint)', fontSize: 11 }}>{mat.batch_name || 'All Batches'}</p>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, marginTop: 12, borderTop: '1px solid var(--border)' }}>
                  <a href={mat.file_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    Open / Download <ExternalLink size={13} />
                  </a>
                  <button
                    onClick={async () => {
                      await api.delete(`/api/admin/study-materials/${mat.id}`);
                      setMaterials(p => p.filter(m => m.id !== mat.id));
                      toast.success('Material deleted');
                    }}
                    style={{ color: '#EF4444', background: 'none', fontSize: 12 }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}

            {activeTab === 'dpp' && dpps.map(d => (
              <div key={d.id} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span className={`badge badge-${d.kind === 'test' ? 'danger' : 'warning'}`} style={{ fontSize: 10 }}>
                      {d.kind === 'test' ? 'MOCK TEST' : 'DPP SET'}
                    </span>
                    <span style={{ color: 'var(--primary-light)', fontSize: 11, fontWeight: 700 }}>{d.subject_name}</span>
                  </div>
                  <h3 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '0.98rem', marginBottom: 6 }}>{d.title}</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{d.total_questions} Questions • {d.duration_minutes} mins • {d.batch_name}</p>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, marginTop: 12, borderTop: '1px solid var(--border)' }}>
                  <span style={{ color: 'var(--text-faint)', fontSize: 11 }}>
                    Due: {d.due_date ? new Date(d.due_date).toLocaleDateString('en-IN') : 'Open'}
                  </span>
                  <button
                    onClick={async () => {
                      await api.delete(`/api/admin/tests/${d.id}`);
                      setDpps(p => p.filter(x => x.id !== d.id));
                      toast.success('Deleted');
                    }}
                    style={{ color: '#EF4444', background: 'none', fontSize: 12 }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create Modal */}
        <AnimatePresence>
          {showModal && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }} onClick={() => setShowModal(false)}>
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 560, maxHeight: '88vh', overflowY: 'auto', background: 'var(--card)', borderRadius: 20, padding: 26, border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                  <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.2rem' }}>
                    Add {activeTab === 'classes' ? 'Live Class' : activeTab === 'lectures' ? 'Recorded Lecture' : activeTab === 'notes' ? 'Study Notes' : 'DPP / Mock Test'}
                  </h2>
                  <button onClick={() => setShowModal(false)} style={{ background: 'none', color: 'var(--text-muted)' }}><X size={20} /></button>
                </div>

                <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {activeTab === 'classes' && (
                    <>
                      <input type="text" value={classForm.title} onChange={e => setClassForm(p => ({ ...p, title: e.target.value }))} className="input-field" placeholder="Live Class Title *" required />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <select value={classForm.platform} onChange={e => setClassForm(p => ({ ...p, platform: e.target.value }))} className="input-field">
                          <option value="jitsi">Jitsi Meet HD (Zero-Config Built-in)</option>
                          <option value="youtube">YouTube Live (1080p60)</option>
                          <option value="zoom">Zoom</option>
                          <option value="gmeet">Google Meet</option>
                        </select>
                        <select value={classForm.quality} onChange={e => setClassForm(p => ({ ...p, quality: e.target.value }))} className="input-field">
                          <option value="1080p">1080p Full HD</option>
                          <option value="720p">720p HD</option>
                          <option value="480p">480p Data Saver</option>
                        </select>
                      </div>
                      <input type="text" value={classForm.meeting_url} onChange={e => setClassForm(p => ({ ...p, meeting_url: e.target.value }))} className="input-field" placeholder={classForm.platform === 'jitsi' ? 'Leave blank to auto-create HD room' : 'https://youtube.com/live/...'} required={classForm.platform !== 'jitsi'} />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <input type="datetime-local" value={classForm.scheduled_at} onChange={e => setClassForm(p => ({ ...p, scheduled_at: e.target.value }))} className="input-field" />
                        <input type="number" value={classForm.duration_minutes} onChange={e => setClassForm(p => ({ ...p, duration_minutes: Number(e.target.value) }))} className="input-field" min={15} placeholder="Minutes" />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <input type="text" value={classForm.subject_name} onChange={e => setClassForm(p => ({ ...p, subject_name: e.target.value }))} className="input-field" placeholder="Subject (e.g. Physics)" />
                        <select
                          value={classForm.batch_id}
                          onChange={e => {
                            const id = e.target.value;
                            const found = batches.find(b => b.id === id);
                            setClassForm(p => ({ ...p, batch_id: id, batch_name: found ? found.title : 'Free Open Class' }));
                          }}
                          className="input-field"
                        >
                          <option value="">Free Open Class (All Students)</option>
                          {batches.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}
                        </select>
                      </div>
                    </>
                  )}

                  {activeTab === 'lectures' && (
                    <>
                      <input type="text" value={lectureForm.title} onChange={e => setLectureForm(p => ({ ...p, title: e.target.value }))} className="input-field" placeholder="Lecture Title *" required />
                      <input type="url" value={lectureForm.video_url} onChange={e => setLectureForm(p => ({ ...p, video_url: e.target.value }))} className="input-field" placeholder="Google Drive Share Link OR YouTube URL *" required />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <input type="text" value={lectureForm.subject_name} onChange={e => setLectureForm(p => ({ ...p, subject_name: e.target.value }))} className="input-field" placeholder="Subject" />
                        <input type="text" value={lectureForm.batch_name} onChange={e => setLectureForm(p => ({ ...p, batch_name: e.target.value }))} className="input-field" placeholder="Batch" />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <input type="text" value={lectureForm.chapter_title} onChange={e => setLectureForm(p => ({ ...p, chapter_title: e.target.value }))} className="input-field" placeholder="Chapter (optional)" />
                        <input type="number" value={lectureForm.duration_minutes} onChange={e => setLectureForm(p => ({ ...p, duration_minutes: Number(e.target.value) }))} className="input-field" min={1} placeholder="Duration (min)" />
                      </div>
                      <textarea value={lectureForm.description} onChange={e => setLectureForm(p => ({ ...p, description: e.target.value }))} className="input-field" rows={2} placeholder="Lecture notes / summary..." />
                    </>
                  )}

                  {activeTab === 'notes' && (
                    <>
                      <input type="text" value={notesForm.title} onChange={e => setNotesForm(p => ({ ...p, title: e.target.value }))} className="input-field" placeholder="Notes Title *" required />
                      <input type="url" value={notesForm.file_url} onChange={e => setNotesForm(p => ({ ...p, file_url: e.target.value }))} className="input-field" placeholder="PDF or Google Drive Link *" required />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <select value={notesForm.type} onChange={e => setNotesForm(p => ({ ...p, type: e.target.value }))} className="input-field">
                          <option value="PDF Notes">PDF Notes</option>
                          <option value="Formula Sheet">Formula Sheet</option>
                          <option value="Assignment">Assignment</option>
                          <option value="DPP Solution">DPP Solution</option>
                        </select>
                        <input type="text" value={notesForm.subject_name} onChange={e => setNotesForm(p => ({ ...p, subject_name: e.target.value }))} className="input-field" placeholder="Subject" />
                      </div>
                      <input type="text" value={notesForm.batch_name} onChange={e => setNotesForm(p => ({ ...p, batch_name: e.target.value }))} className="input-field" placeholder="Batch Name" />
                    </>
                  )}

                  {activeTab === 'dpp' && (
                    <>
                      <input type="text" value={dppForm.title} onChange={e => setDppForm(p => ({ ...p, title: e.target.value }))} className="input-field" placeholder="DPP / Test Title *" required />
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <select value={dppForm.kind} onChange={e => setDppForm(p => ({ ...p, kind: e.target.value }))} className="input-field">
                          <option value="dpp">Daily Practice (DPP)</option>
                          <option value="test">Mock / Milestone Test</option>
                        </select>
                        <input type="text" value={dppForm.subject_name} onChange={e => setDppForm(p => ({ ...p, subject_name: e.target.value }))} className="input-field" placeholder="Subject" />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <input type="number" value={dppForm.total_questions} onChange={e => setDppForm(p => ({ ...p, total_questions: Number(e.target.value) }))} className="input-field" min={1} placeholder="Total Qs" />
                        <input type="number" value={dppForm.duration_minutes} onChange={e => setDppForm(p => ({ ...p, duration_minutes: Number(e.target.value) }))} className="input-field" min={5} placeholder="Minutes" />
                      </div>
                      <input type="url" value={dppForm.pdf_url} onChange={e => setDppForm(p => ({ ...p, pdf_url: e.target.value }))} className="input-field" placeholder="Optional PDF / Drive Question Sheet URL" />
                    </>
                  )}

                  <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                    <button type="submit" disabled={submitting} className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
                      {submitting ? <Spinner size={18} /> : 'Save & Publish'}
                    </button>
                    <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Attach Google Drive Recording Modal */}
        <AnimatePresence>
          {recordingModalClass && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }} onClick={() => setRecordingModalClass(null)}>
              <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 500, background: 'var(--card)', borderRadius: 20, padding: 26, border: '1px solid rgba(16,185,129,0.4)' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.15rem', marginBottom: 6 }}>Attach Google Drive Recording</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 14 }}>
                  For: <strong style={{ color: 'var(--text)' }}>{recordingModalClass.title}</strong>
                </p>
                <a href={DRIVE_FOLDER_URL} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#10B981', fontSize: 12, fontWeight: 700, marginBottom: 14 }}>
                  <HardDrive size={14} /> Open your Google Drive Recording Folder <ExternalLink size={12} />
                </a>
                <form onSubmit={handleAttachDriveRecording} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <input type="url" value={driveUrlInput} onChange={e => setDriveUrlInput(e.target.value)} className="input-field" placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing" required />
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn-primary" style={{ flex: 1, justifyContent: 'center', background: '#10B981' }}>
                      Link & Publish to Students
                    </button>
                    <button type="button" onClick={() => setRecordingModalClass(null)} className="btn-secondary">Cancel</button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Video Preview Modal */}
        <AnimatePresence>
          {previewVideo && (
            <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, zIndex: 1100 }} onClick={() => setPreviewVideo(null)}>
              <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 960, background: '#0F172A', borderRadius: 18, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.12)' }}>
                <div style={{ padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <p style={{ color: 'white', fontWeight: 700, fontSize: 14 }}>{previewVideo.title}</p>
                  <button onClick={() => setPreviewVideo(null)} style={{ background: 'none', color: '#94A3B8' }}><X size={20} /></button>
                </div>
                <div style={{ aspectRatio: '16/9', background: '#000' }}>
                  <iframe src={getEmbedVideoUrl(previewVideo.url)} title={previewVideo.title} style={{ width: '100%', height: '100%', border: 'none' }} allow="autoplay; fullscreen" allowFullScreen />
                </div>
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </AdminLayout>
  );
};

export default AdminContentManagerPage;
