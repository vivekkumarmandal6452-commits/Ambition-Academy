import React, { useEffect, useState } from 'react';
import { Megaphone, Plus, Trash2, Pin } from 'lucide-react';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import toast from 'react-hot-toast';

const AdminAnnouncementsPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState('general');
  const [batchName, setBatchName] = useState('All Batches');
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    document.title = 'Announcements | Ambition Academy Admin';
    load();
  }, []);

  const load = async () => {
    try {
      const { data } = await api.get('/api/admin/announcements');
      setItems(data?.data || []);
    } catch {}
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    try {
      const { data } = await api.post('/api/admin/announcements', {
        title: title.trim(),
        content: content.trim(),
        type,
        batch_name: batchName,
        is_pinned: isPinned,
      });
      if (data?.data) setItems(prev => [data.data, ...prev]);
      setTitle('');
      setContent('');
      setIsPinned(false);
      toast.success('Announcement broadcast to students!');
    } catch { toast.error('Failed to publish'); }
  };

  const remove = async (id: string) => {
    await api.delete(`/api/admin/announcements/${id}`);
    setItems(prev => prev.filter(a => a.id !== id));
    toast.success('Announcement deleted');
  };

  return (
    <AdminLayout>
      <div style={{ padding: '24px 28px', maxWidth: 1120, margin: '0 auto' }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.65rem', marginBottom: 4 }}>
            Announcements & Notice Board
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Broadcast class timings, exam alerts, and updates instantly to all students.</p>
        </div>

        <form onSubmit={handlePublish} className="card" style={{ padding: 22, marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="input-field" placeholder="Announcement Title *" required />
          <textarea value={content} onChange={e => setContent(e.target.value)} className="input-field" rows={3} placeholder="Write message for students..." required />
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <select value={type} onChange={e => setType(e.target.value)} className="input-field" style={{ width: 160 }}>
              <option value="general">General Notice</option>
              <option value="class">Live Class Alert</option>
              <option value="test">Test / DPP Alert</option>
              <option value="batch">Batch Update</option>
            </select>
            <input type="text" value={batchName} onChange={e => setBatchName(e.target.value)} className="input-field" style={{ width: 200 }} placeholder="Batch Name" />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text)', fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={isPinned} onChange={e => setIsPinned(e.target.checked)} /> Pin to Top
            </label>
            <button type="submit" className="btn-primary" style={{ marginLeft: 'auto' }}>
              <Plus size={16} /> Broadcast Announcement
            </button>
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {items.map(a => (
            <div key={a.id} className="card" style={{ padding: 20, borderLeft: a.is_pinned ? '4px solid #F59E0B' : '4px solid var(--primary)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {a.is_pinned && <span className="badge badge-warning"><Pin size={10} /> PINNED</span>}
                  <span className="badge badge-primary">{a.type}</span>
                  <span style={{ color: 'var(--text-faint)', fontSize: 11 }}>{a.batch_name || 'All Batches'}</span>
                </div>
                <button onClick={() => remove(a.id)} style={{ background: 'none', color: '#EF4444' }}><Trash2 size={15} /></button>
              </div>
              <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.05rem', marginBottom: 4 }}>{a.title}</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>{a.content}</p>
            </div>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminAnnouncementsPage;
