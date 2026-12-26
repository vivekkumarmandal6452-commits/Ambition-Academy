import React, { useEffect, useState } from 'react';
import { HelpCircle, Send, CheckCircle, Trash2 } from 'lucide-react';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { EmptyState } from '../../components/ui';

const AdminDoubtsPage: React.FC = () => {
  const [doubts, setDoubts] = useState<any[]>([]);
  const [filter, setFilter] = useState('');
  const [replies, setReplies] = useState<Record<string, string>>({});

  useEffect(() => {
    document.title = 'Doubt Engine | Ambition Academy Admin';
    loadDoubts();
  }, [filter]);

  const loadDoubts = async () => {
    try {
      const { data } = await api.get('/api/admin/doubts', { params: { status: filter || undefined } });
      setDoubts(data?.data || []);
    } catch {}
  };

  const sendReply = async (id: string) => {
    const text = (replies[id] || '').trim();
    if (!text) return;
    try {
      const { data } = await api.post(`/api/admin/doubts/${id}/answer`, { answer_text: text });
      if (data?.data) setDoubts(prev => prev.map(d => d.id === id ? data.data : d));
      setReplies(p => ({ ...p, [id]: '' }));
      toast.success('Reply posted to student!');
    } catch { toast.error('Failed to post reply'); }
  };

  const markResolved = async (id: string) => {
    const { data } = await api.put(`/api/admin/doubts/${id}/status`, { status: 'resolved' });
    if (data?.data) setDoubts(prev => prev.map(d => d.id === id ? data.data : d));
    toast.success('Marked resolved');
  };

  const deleteDoubt = async (id: string) => {
    await api.delete(`/api/admin/doubts/${id}`);
    setDoubts(prev => prev.filter(d => d.id !== id));
    toast.success('Doubt removed');
  };

  return (
    <AdminLayout>
      <div style={{ padding: '24px 28px', maxWidth: 1180, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 22 }}>
          <div>
            <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.65rem', marginBottom: 4 }}>
              Doubt Resolution Queue
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>View and reply to every student doubt across all batches.</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {[
              { label: 'All', val: '' },
              { label: 'Pending', val: 'pending' },
              { label: 'Answered', val: 'answered' },
              { label: 'Resolved', val: 'resolved' },
            ].map(f => (
              <button
                key={f.val}
                onClick={() => setFilter(f.val)}
                style={{
                  padding: '8px 14px', borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                  background: filter === f.val ? 'var(--primary)' : 'var(--card)',
                  color: filter === f.val ? 'white' : 'var(--text-muted)',
                  border: '1px solid var(--border)',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {doubts.length === 0 ? (
          <EmptyState icon={<HelpCircle size={48} />} title="No doubts in queue" description="Students' submitted doubts will appear right here." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {doubts.map(d => (
              <div key={d.id} className="card" style={{ padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span className={`badge badge-${d.status === 'resolved' ? 'success' : d.status === 'answered' ? 'info' : 'warning'}`}>{d.status}</span>
                      <span style={{ color: 'var(--primary-light)', fontSize: 12, fontWeight: 700 }}>{d.subject_name}</span>
                      <span style={{ color: 'var(--text-faint)', fontSize: 11 }}>by {d.student_name} • {d.batch_name}</span>
                    </div>
                    <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.05rem', marginBottom: 4 }}>{d.title}</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>{d.description}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {d.status !== 'resolved' && (
                      <button onClick={() => markResolved(d.id)} className="btn-secondary" style={{ padding: '6px 10px', fontSize: 11, color: '#10B981' }}>
                        <CheckCircle size={13} /> Resolve
                      </button>
                    )}
                    <button onClick={() => deleteDoubt(d.id)} style={{ background: 'none', color: '#EF4444' }}><Trash2 size={15} /></button>
                  </div>
                </div>

                {(d.answers || []).length > 0 && (
                  <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {d.answers.map((a: any) => (
                      <div key={a.id}>
                        <p style={{ fontSize: 11, fontWeight: 800, color: '#10B981' }}>★ {a.answered_by}</p>
                        <p style={{ fontSize: 13, color: 'var(--text)' }}>{a.answer_text}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <input
                    type="text"
                    value={replies[d.id] || ''}
                    onChange={e => setReplies(p => ({ ...p, [d.id]: e.target.value }))}
                    placeholder="Write faculty reply to student..."
                    className="input-field"
                    style={{ fontSize: 13, padding: '10px 14px' }}
                  />
                  <button onClick={() => sendReply(d.id)} className="btn-primary" style={{ padding: '10px 18px', fontSize: 13 }}>
                    <Send size={14} /> Reply
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminDoubtsPage;
