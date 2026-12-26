import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Mail, Lock, ArrowRight, ShieldCheck, GraduationCap } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Spinner } from '../../components/ui';
import AmbitionLogo from '../../components/common/AmbitionLogo';
import toast from 'react-hot-toast';

const LoginPage: React.FC = () => {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { toast.error('Please fill in all fields'); return; }
    setLoading(true);
    try {
      const profile = await signIn(email, password);
      if (profile.role === 'admin') {
        toast.success('Signed in to Admin Control Panel');
        navigate('/admin', { replace: true });
      } else {
        toast.success(`Welcome back, ${profile.name?.split(' ')[0] || 'Student'}!`);
        navigate('/student', { replace: true });
      }
    } catch (err: any) {
      toast.error(err?.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px' }}>
      <div style={{ position: 'fixed', top: '20%', left: '50%', transform: 'translateX(-50%)', width: 700, height: 460, background: 'radial-gradient(ellipse, rgba(124,58,237,0.18) 0%, transparent 70%)', pointerEvents: 'none' }} />

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ width: '100%', maxWidth: 440, position: 'relative' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <Link to="/" style={{ textDecoration: 'none', display: 'inline-block' }}>
            <AmbitionLogo variant="primary" size={44} showTagline={true} />
          </Link>
        </div>

        <div className="card" style={{ padding: 36, borderRadius: 22 }}>
          <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.55rem', marginBottom: 6, textAlign: 'center' }}>
            Welcome Back
          </h1>
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', marginBottom: 24, fontSize: 14 }}>
            Sign in with your Ambition Academy account. You will be routed strictly to your authorized portal.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 24 }}>
            <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <GraduationCap size={16} color="var(--primary-light)" />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>Student Portal</span>
            </div>
            <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} color="#EF4444" />
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>Admin Console</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 600, display: 'block', marginBottom: 6 }}>Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field"
                  style={{ paddingLeft: 40 }}
                  required
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <label style={{ color: 'var(--text-muted)', fontSize: 13, fontWeight: 600 }}>Password</label>
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="input-field"
                  style={{ paddingLeft: 40, paddingRight: 40 }}
                  required
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', color: 'var(--text-faint)' }}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary" style={{ justifyContent: 'center', padding: '13px', fontSize: '0.98rem', marginTop: 4 }}>
              {loading ? <Spinner size={20} /> : <>Sign In Securely <ArrowRight size={16} /></>}
            </button>
          </form>

          <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: 14, marginTop: 20 }}>
            New student?{' '}
            <Link to="/signup" style={{ color: 'var(--primary-light)', fontWeight: 700 }}>Create free account</Link>
          </p>
        </div>

        <p style={{ color: 'var(--text-faint)', fontSize: 12, textAlign: 'center', marginTop: 18 }}>
          Role-isolated portals: Students and Admins cannot cross-access each other's workspace.
        </p>
      </motion.div>
    </div>
  );
};

export default LoginPage;
