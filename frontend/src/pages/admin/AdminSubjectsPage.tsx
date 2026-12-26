import React, { useEffect, useState } from 'react';
import { Layers, Plus, Trash2, BookOpen } from 'lucide-react';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import toast from 'react-hot-toast';

const AdminSubjectsPage: React.FC = () => {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [subjectName, setSubjectName] = useState('');
  const [batchName, setBatchName] = useState('');
  const [color, setColor] = useState('#7C3AED');
  const [chapterInputs, setChapterInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    document.title = 'Subjects & Chapters | Ambition Academy Admin';
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    try {
      const { data } = await api.get('/api/admin/subjects');
      setSubjects(data?.data || []);
    } catch {}
  };

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;
    try {
      const { data } = await api.post('/api/admin/subjects', { name: subjectName.trim(), batch_name: batchName, color });
      if (data?.data) setSubjects(prev => [...prev, data.data]);
      setSubjectName('');
      toast.success('Subject created!');
    } catch { toast.error('Failed to add subject'); }
  };

  const addChapter = async (subjectId: string) => {
    const title = (chapterInputs[subjectId] || '').trim();
    if (!title) return;
    try {
      const { data } = await api.post('/api/admin/chapters', { subject_id: subjectId, title });
      if (data?.data) setSubjects(prev => prev.map(s => s.id === subjectId ? data.data : s));
      setChapterInputs(p => ({ ...p, [subjectId]: '' }));
      toast.success('Chapter added!');
    } catch { toast.error('Failed to add chapter'); }
  };

  const deleteSubject = async (id: string) => {
    await api.delete(`/api/admin/subjects/${id}`);
    setSubjects(prev => prev.filter(s => s.id !== id));
    toast.success('Subject deleted');
  };

  const deleteChapter = async (subjectId: string, chapterId: string) => {
    await api.delete(`/api/admin/subjects/${subjectId}/chapters/${chapterId}`);
    setSubjects(prev => prev.map(s => s.id === subjectId ? { ...s, chapters: s.chapters.filter((c: any) => c.id !== chapterId) } : s));
    toast.success('Chapter deleted');
  };

  return (
    <AdminLayout>
      <div style={{ padding: '24px 28px', maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.65rem', marginBottom: 4 }}>
            Subjects & Chapters Builder
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Organize syllabus hierarchy for batches, lectures, and study notes.</p>
        </div>

        <form onSubmit={addSubject} className="card" style={{ padding: 20, marginBottom: 24, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'center' }}>
          <input type="text" value={subjectName} onChange={e => setSubjectName(e.target.value)} className="input-field" placeholder="New Subject (e.g. Modern Physics)" required />
          <input type="text" value={batchName} onChange={e => setBatchName(e.target.value)} className="input-field" placeholder="Target Batch" />
          <input type="color" value={color} onChange={e => setColor(e.target.value)} style={{ height: 44, width: '100%', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--card-raised)', cursor: 'pointer', padding: 4 }} />
          <button type="submit" className="btn-primary" style={{ justifyContent: 'center' }}>
            <Plus size={16} /> Add Subject
          </button>
        </form>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 18 }}>
          {subjects.map(subj => (
            <div key={subj.id} className="card" style={{ padding: 22, borderTop: `3px solid ${subj.color || '#7C3AED'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: `${subj.color || '#7C3AED'}22`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Layers size={18} style={{ color: subj.color || '#7C3AED' }} />
                  </div>
                  <div>
                    <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.05rem' }}>{subj.name}</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{subj.batch_name} • {subj.chapters?.length || 0} chapters</p>
                  </div>
                </div>
                <button onClick={() => deleteSubject(subj.id)} style={{ background: 'none', color: '#EF4444' }}><Trash2 size={15} /></button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
                {(subj.chapters || []).map((ch: any, idx: number) => (
                  <div key={ch.id} style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--card-raised)', border: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <BookOpen size={13} color={subj.color || '#7C3AED'} /> {idx + 1}. {ch.title}
                    </span>
                    <button onClick={() => deleteChapter(subj.id, ch.id)} style={{ background: 'none', color: 'var(--text-faint)' }}><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={chapterInputs[subj.id] || ''}
                  onChange={e => setChapterInputs(p => ({ ...p, [subj.id]: e.target.value }))}
                  placeholder="Add chapter title..."
                  className="input-field"
                  style={{ fontSize: 12, padding: '8px 12px' }}
                />
                <button onClick={() => addChapter(subj.id)} className="btn-secondary" style={{ padding: '8px 14px', fontSize: 12 }}>
                  <Plus size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminSubjectsPage;
