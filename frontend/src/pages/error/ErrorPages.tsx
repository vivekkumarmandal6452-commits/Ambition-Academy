import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, ArrowLeft, ShieldAlert, Lock, LogOut } from 'lucide-react';
import AmbitionLogo from '../../components/common/AmbitionLogo';
import { useAuth } from '../../contexts/AuthContext';

export const NotFoundPage: React.FC = () => (
  <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ maxWidth: 460 }}>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'center' }}>
        <AmbitionLogo variant="primary" size={48} showTagline={true} />
      </div>
      <h1 style={{ fontSize: '4.5rem', fontWeight: 900, fontFamily: 'var(--font-display)', color: 'var(--primary-light)', lineHeight: 1 }}>
        404
      </h1>
      <h2 style={{ fontSize: '1.5rem', color: 'var(--text)', fontWeight: 700, marginTop: 8, marginBottom: 12 }}>
        Page Not Found
      </h2>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: 1.7, marginBottom: 32 }}>
        The page you are looking for doesn't exist, was removed, or is temporarily unavailable.
      </p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link to="/" className="btn-primary" style={{ padding: '12px 24px', fontSize: 14 }}>
          <Home size={16} /> Go Home
        </Link>
        <button onClick={() => window.history.back()} className="btn-secondary" style={{ padding: '12px 24px', fontSize: 14 }}>
          <ArrowLeft size={16} /> Go Back
        </button>
      </div>
    </motion.div>
  </div>
);

interface ForbiddenProps {
  variant?: 'student-to-admin' | 'admin-to-student';
}

export const ForbiddenPage: React.FC<ForbiddenProps> = ({ variant = 'student-to-admin' }) => {
  const isAdminBlocked = variant === 'admin-to-student';
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const handleSwitchAccount = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="card"
        style={{ maxWidth: 480, padding: '44px 36px', border: '1px solid rgba(239,68,68,0.35)' }}
      >
        <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'center' }}>
          <AmbitionLogo variant="primary" size={42} showTagline={false} />
        </div>
        <div style={{
          width: 68, height: 68, borderRadius: '50%',
          background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.35)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 18px',
        }}>
          {isAdminBlocked ? <Lock size={30} color="#EF4444" /> : <ShieldAlert size={30} color="#EF4444" />}
        </div>
        <span className="badge badge-danger" style={{ marginBottom: 12 }}>403 • STRICT ROLE ISOLATION</span>
        <h2 style={{ fontSize: '1.45rem', color: 'var(--text)', fontWeight: 800, fontFamily: 'var(--font-display)', marginTop: 8, marginBottom: 12 }}>
          {isAdminBlocked ? 'Student Portal Restricted' : 'Admin Portal Restricted'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.94rem', lineHeight: 1.7, marginBottom: 28 }}>
          {isAdminBlocked
            ? 'You are signed in as Master Admin. For strict security & separation, Admin accounts cannot access or switch into the Student portal.'
            : 'You are signed in as a Student. Only authorized Administrators can access the Admin Control Panel. Sign out below to log in with your Admin account.'}
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link
            to={isAdminBlocked ? '/admin' : '/student'}
            className="btn-primary"
            style={{ padding: '12px 20px', fontSize: 14 }}
          >
            <Home size={16} />
            {isAdminBlocked ? 'Return to Admin Panel' : 'Return to Student Dashboard'}
          </Link>
          <button
            type="button"
            onClick={handleSwitchAccount}
            disabled={signingOut}
            className="btn-secondary"
            style={{ padding: '12px 20px', fontSize: 14 }}
          >
            <LogOut size={16} />
            {signingOut ? 'Signing out...' : isAdminBlocked ? 'Logout & Student Login' : 'Logout & Admin Login'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default NotFoundPage;
