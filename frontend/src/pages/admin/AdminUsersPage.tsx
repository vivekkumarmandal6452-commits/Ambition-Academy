import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Users, Search, RefreshCw, Clock, AlertTriangle } from 'lucide-react';
import { adminService } from '../../services';
import { Profile } from '../../types';
import { TableSkeleton, EmptyState, Avatar } from '../../components/ui';
import AdminLayout from './AdminLayout';
import toast from 'react-hot-toast';

const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<(Profile & { last_login_at?: string; login_count?: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [total, setTotal] = useState(0);
  const [storageMode, setStorageMode] = useState<string>('');
  const [loadError, setLoadError] = useState<string>('');

  useEffect(() => {
    document.title = 'Users & Students | Ambition Academy Admin';
    loadUsers(true);
    // Auto-refresh every 15s AND on tab focus so logged-in students appear immediately
    const timer = window.setInterval(() => loadUsers(false), 15000);
    const onFocus = () => loadUsers(false);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [search, roleFilter]);

  const loadUsers = async (showSkeleton = false) => {
    if (showSkeleton) setLoading(true);
    else setRefreshing(true);
    try {
      const res = await adminService.getUsers({ search: search || undefined, role: roleFilter || undefined });
      const list = Array.isArray(res.data) ? res.data : [];
      setUsers(list);
      setTotal(res.pagination?.total ?? list.length);
      if (res.storage_mode) setStorageMode(res.storage_mode);
      setLoadError('');
    } catch (e: any) {
      setLoadError(e?.message || 'Failed to load user list');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const toggleActive = async (user: Profile) => {
    try {
      await adminService.updateUser(user.id, { is_active: !user.is_active });
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: !u.is_active } : u));
      toast.success(`User ${user.is_active ? 'deactivated' : 'activated'}`);
    } catch {
      toast.error('Failed to update user');
    }
  };

  const changeRole = async (user: Profile, role: string) => {
    try {
      await adminService.updateUser(user.id, { role: role as any });
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: role as any } : u));
      toast.success(`Role updated to ${role}`);
    } catch {
      toast.error('Failed to update role');
    }
  };

  const formatLastSeen = (ts?: string) => {
    if (!ts) return '—';
    const d = new Date(ts);
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffMin < 1440) return `${Math.floor(diffMin / 60)}h ago`;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  return (
    <AdminLayout>
      <div style={{ padding: 28, maxWidth: 1340, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.65rem', marginBottom: 4 }}>
              Users &amp; Student Logins
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              {total} registered user{total === 1 ? '' : 's'} • Auto-updates every 15s whenever a student signs up or logs in.
            </p>
          </div>
          <button onClick={() => loadUsers(false)} className="btn-secondary" style={{ padding: '9px 16px', fontSize: 13 }}>
            <RefreshCw size={15} style={{ animation: refreshing ? 'spin 1s linear infinite' : undefined }} />
            {refreshing ? 'Refreshing...' : 'Refresh List'}
          </button>
        </div>

        {/* Ephemeral Storage Warning (Vercel without Supabase) */}
        {storageMode === 'ephemeral_memory' && (
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '14px 16px', marginBottom: 18, borderRadius: 12, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.4)' }}>
            <AlertTriangle size={18} color="#F59E0B" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 12.5, lineHeight: 1.55, color: 'var(--text-muted)' }}>
              <strong style={{ color: '#F59E0B' }}>Temporary Server Memory Active:</strong> Logout does <strong>not</strong> delete student data, but Vercel restarts/scales serverless containers when <code>SUPABASE_URL</code> &amp; <code>SUPABASE_SERVICE_ROLE_KEY</code> are not set in Vercel Environment Variables. Add Supabase keys in Vercel to save all students, batches, and classes permanently.
            </div>
          </div>
        )}

        {loadError && (
          <div style={{ padding: '12px 16px', marginBottom: 16, borderRadius: 10, background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#FCA5A5', fontSize: 13 }}>
            {loadError}
          </div>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
            <input type="text" placeholder="Search by name or email..." value={search} onChange={e => setSearch(e.target.value)} className="input-field" style={{ paddingLeft: 40 }} />
          </div>
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className="input-field" style={{ width: 170 }}>
            <option value="">All Roles</option>
            <option value="student">Student</option>
            <option value="instructor">Instructor</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={<Users size={48} />}
            title="No students logged in yet"
            description="When a student signs up or logs in, their name, email, and last login time will appear right here automatically."
          />
        ) : (
          <div className="table-container">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--card-raised)' }}>
                  {['User', 'Email', 'Role', 'Status', 'Last Login', 'Joined', 'Actions'].map(h => (
                    <th key={h} className="table-header">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((user, i) => {
                  const recentlyActive = user.last_login_at && (Date.now() - new Date(user.last_login_at).getTime()) < 5 * 60000;
                  return (
                    <motion.tr key={user.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} style={{ background: 'var(--card)' }}>
                      <td className="table-cell">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ position: 'relative' }}>
                            <Avatar name={user.name || 'S'} src={user.avatar_url} size={36} />
                            {recentlyActive && (
                              <span style={{ position: 'absolute', bottom: 0, right: 0, width: 10, height: 10, borderRadius: '50%', background: '#10B981', border: '2px solid var(--card)' }} title="Active recently" />
                            )}
                          </div>
                          <div>
                            <span style={{ color: 'var(--text)', fontWeight: 700, fontSize: 14, display: 'block' }}>{user.name || '—'}</span>
                            {user.login_count ? <span style={{ color: 'var(--text-faint)', fontSize: 10 }}>{user.login_count} login{user.login_count > 1 ? 's' : ''}</span> : null}
                          </div>
                        </div>
                      </td>
                      <td className="table-cell" style={{ color: 'var(--text-muted)', fontSize: 13 }}>{user.email}</td>
                      <td className="table-cell">
                        <select
                          value={user.role}
                          onChange={e => changeRole(user, e.target.value)}
                          style={{ background: 'var(--card-raised)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 6, padding: '4px 8px', fontSize: 12, cursor: 'pointer' }}
                        >
                          <option value="student">Student</option>
                          <option value="instructor">Instructor</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="table-cell">
                        <span className={`badge badge-${user.is_active ? 'success' : 'danger'}`} style={{ fontSize: 11 }}>
                          {user.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="table-cell" style={{ color: recentlyActive ? '#10B981' : 'var(--text-muted)', fontSize: 12, fontWeight: recentlyActive ? 700 : 500 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={12} /> {formatLastSeen(user.last_login_at || user.updated_at)}
                        </span>
                      </td>
                      <td className="table-cell" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {new Date(user.created_at).toLocaleDateString('en-IN')}
                      </td>
                      <td className="table-cell">
                        <div style={{ display: 'flex', gap: 8 }}>
                          <Link
                            to={`/admin/students/${user.id}`}
                            style={{ textDecoration: 'none', padding: '6px 12px', borderRadius: 6, fontSize: 12, border: '1px solid rgba(124,58,237,0.3)', background: 'rgba(124,58,237,0.1)', color: 'var(--primary-light)', fontWeight: 600 }}
                          >
                            Analytics
                          </Link>
                          <button
                            onClick={() => toggleActive(user)}
                            style={{ padding: '6px 12px', borderRadius: 6, fontSize: 12, cursor: 'pointer', border: '1px solid var(--border)', background: 'var(--card-raised)', color: user.is_active ? 'var(--danger)' : '#10B981' }}
                          >
                            {user.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminUsersPage;
