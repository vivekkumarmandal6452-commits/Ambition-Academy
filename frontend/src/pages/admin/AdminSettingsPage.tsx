import React, { useEffect, useState } from 'react';
import { HardDrive, ShieldCheck, ExternalLink, Save, Radio, CheckCircle2, AlertTriangle } from 'lucide-react';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { DRIVE_FOLDER_URL } from '../../utils/media';

const AdminSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<any>({
    academy_name: 'Ambition Academy',
    tagline: 'Learn. Achieve. Go Beyond.',
    google_drive_folder_id: '1Akh9KQk__3RSzBIGB8zL9u5P2bOBM43I',
    google_drive_folder_url: DRIVE_FOLDER_URL,
    default_live_platform: 'jitsi',
    default_stream_quality: '1080p',
    auto_publish_recording: true,
    strict_role_isolation: true,
  });
  const [driveAuth, setDriveAuth] = useState<any>({ configured: false, mode: 'manual_link' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = 'Google Drive & Settings | Ambition Academy Admin';
    api.get('/api/admin/settings').then(({ data }) => {
      if (data?.data) {
        setSettings(data.data);
        setDriveAuth(data.data.drive_auth || { configured: false, mode: 'manual_link' });
      }
    }).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/api/admin/settings', settings);
      if (data?.data) setSettings(data.data);
      toast.success('Settings saved!');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div style={{ padding: '24px 28px', maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.65rem', marginBottom: 4 }}>
            Google Drive Vault & Platform Settings
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Configure recording storage folder, default live class streaming engine, and security policies.
          </p>
        </div>

        {/* Drive Connection Status Card */}
        <div className="card" style={{ padding: 24, marginBottom: 22, border: `1px solid ${driveAuth.configured ? 'rgba(16,185,129,0.4)' : 'rgba(245,158,11,0.4)'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
            <div style={{ display: 'flex', gap: 14 }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: driveAuth.configured ? 'rgba(16,185,129,0.16)' : 'rgba(245,158,11,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {driveAuth.configured ? <CheckCircle2 size={24} color="#10B981" /> : <AlertTriangle size={24} color="#F59E0B" />}
              </div>
              <div>
                <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.05rem', marginBottom: 4 }}>
                  {driveAuth.configured ? 'Automatic Server Upload Active' : 'Manual Link Mode Active (Ready to Upgrade to Auto-Upload)'}
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 13, maxWidth: 580, lineHeight: 1.6 }}>
                  {driveAuth.configured
                    ? `Mode: ${driveAuth.mode}. Recordings stopped in Live Studio upload automatically to your Drive folder.`
                    : 'Right now, Live Studio records your class in HD, downloads the .webm file, opens your Drive folder, and embeds any Drive link you paste. To enable 1-click automatic server upload, add the env vars below to backend/.env (or Render/Vercel env).'}
                </p>
              </div>
            </div>
            <a href={settings.google_drive_folder_url || DRIVE_FOLDER_URL} target="_blank" rel="noopener noreferrer" className="btn-secondary" style={{ color: '#10B981', borderColor: 'rgba(16,185,129,0.35)' }}>
              <HardDrive size={15} /> Open Folder <ExternalLink size={13} />
            </a>
          </div>

          {!driveAuth.configured && (
            <div style={{ marginTop: 18, padding: 16, borderRadius: 12, background: 'var(--bg-deep)', border: '1px solid var(--border)', fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.7 }}>
              <p style={{ color: 'var(--text)', fontWeight: 800, marginBottom: 6 }}>3-Step Setup for 100% Automatic Google Drive Upload:</p>
              <p>1. Go to <strong>Google Cloud Console</strong> → Enable <strong>Google Drive API</strong>.</p>
              <p>2. Create OAuth2 Credentials (or a Service Account JSON) &amp; share folder <code style={{ color: '#10B981' }}>1Akh9KQk__3RSzBIGB8zL9u5P2bOBM43I</code> as Editor.</p>
              <p>3. Add to <code style={{ color: 'var(--primary-light)' }}>backend/.env</code>:</p>
              <pre style={{ marginTop: 8, padding: 10, borderRadius: 8, background: 'var(--card)', color: '#A78BFA', overflowX: 'auto', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
{`GOOGLE_DRIVE_FOLDER_ID=1Akh9KQk__3RSzBIGB8zL9u5P2bOBM43I
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REFRESH_TOKEN=...`}
              </pre>
            </div>
          )}
        </div>

        {/* Settings Form */}
        <form onSubmit={handleSave} className="card" style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <div>
              <label style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>Academy Name</label>
              <input type="text" value={settings.academy_name || ''} onChange={e => setSettings((p: any) => ({ ...p, academy_name: e.target.value }))} className="input-field" />
            </div>
            <div>
              <label style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>Tagline</label>
              <input type="text" value={settings.tagline || ''} onChange={e => setSettings((p: any) => ({ ...p, tagline: e.target.value }))} className="input-field" />
            </div>
          </div>

          <div>
            <label style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>Google Drive Recording Folder URL</label>
            <input type="url" value={settings.google_drive_folder_url || ''} onChange={e => setSettings((p: any) => ({ ...p, google_drive_folder_url: e.target.value }))} className="input-field" />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
            <div>
              <label style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <Radio size={13} /> Default Live Streaming Engine
              </label>
              <select value={settings.default_live_platform || 'jitsi'} onChange={e => setSettings((p: any) => ({ ...p, default_live_platform: e.target.value }))} className="input-field">
                <option value="jitsi">Jitsi Meet HD (Zero-Config Built-in)</option>
                <option value="youtube">YouTube Live (1080p60 + Unlimited Viewers)</option>
                <option value="studio">Ambition Browser Studio (Camera/Screen + Rec)</option>
              </select>
            </div>
            <div>
              <label style={{ color: 'var(--text-muted)', fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 6 }}>Default Video Quality</label>
              <select value={settings.default_stream_quality || '1080p'} onChange={e => setSettings((p: any) => ({ ...p, default_stream_quality: e.target.value }))} className="input-field">
                <option value="1080p">1080p Full HD (Best)</option>
                <option value="720p">720p HD (Balanced)</option>
                <option value="480p">480p SD (Low Bandwidth)</option>
              </select>
            </div>
          </div>

          {/* Role Isolation Locked Indicator */}
          <div style={{ padding: 14, borderRadius: 12, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.3)', display: 'flex', alignItems: 'center', gap: 12 }}>
            <ShieldCheck size={20} color="var(--primary-light)" />
            <div>
              <p style={{ color: 'var(--text)', fontSize: 13, fontWeight: 800 }}>Strict Role Isolation: LOCKED ON</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                Students cannot access `/admin/*` routes. Admins cannot access `/student/*` routes. No cross-portal switching is permitted.
              </p>
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary" style={{ alignSelf: 'flex-start' }}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Platform Settings'}
          </button>
        </form>
      </div>
    </AdminLayout>
  );
};

export default AdminSettingsPage;
