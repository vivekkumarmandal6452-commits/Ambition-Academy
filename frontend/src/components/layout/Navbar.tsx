import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, X, Moon, Sun, ChevronDown, BookOpen,
  Users, Zap, TestTube, Image,
  LayoutDashboard, User, LogOut, ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import AmbitionLogo from '../common/AmbitionLogo';

const navLinks = [
  { label: 'Courses', href: '/courses', icon: BookOpen },
  { label: 'Batches', href: '/batches', icon: Users },
  { label: 'Gallery', href: '/gallery', icon: Image },
];

const Navbar: React.FC = () => {
  const { user, profile, isAdmin, signOut } = useAuth();
  const { toggleTheme, isDark } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
    setProfileOpen(false);
  };

  const getCleanName = () => {
    const rawName = profile?.name || '';
    if (rawName && !rawName.includes('@')) return rawName.trim();
    const rawEmail = profile?.email || (user as any)?.email || '';
    if (rawEmail.includes('@')) {
      const handle = rawEmail.split('@')[0].replace(/[0-9_.-]/g, '').trim();
      return handle ? handle.charAt(0).toUpperCase() + handle.slice(1) : 'User';
    }
    return 'User';
  };

  const getFirstName = () => getCleanName().split(' ')[0].slice(0, 12);
  const getFirstLetter = () => getCleanName().charAt(0).toUpperCase() || 'U';

  return (
    <header
      className="glass"
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        borderBottom: '1px solid var(--border)',
      }}
    >
      <nav style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px', height: 68, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Link to="/" style={{ textDecoration: 'none' }}>
          <AmbitionLogo variant="primary" size={34} showTagline={false} />
        </Link>

        <ul style={{ display: 'flex', alignItems: 'center', gap: 6, listStyle: 'none', margin: 0, padding: 0 }} className="hidden md:flex">
          {navLinks.map(link => (
            <li key={link.label}>
              <Link
                to={link.href}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  fontSize: '14px',
                  fontWeight: 600,
                  color: location.pathname === link.href ? 'var(--primary-light)' : 'var(--text-muted)',
                  background: location.pathname === link.href ? 'rgba(124,58,237,0.1)' : 'transparent',
                  transition: 'var(--transition)',
                  textDecoration: 'none',
                  display: 'block',
                }}
              >
                {link.label}
              </Link>
            </li>
          ))}
          {!isAdmin && user && (
            <>
              <li>
                <Link to="/student/classes" style={{ padding: '8px 14px', borderRadius: 10, fontSize: 14, fontWeight: 600, color: '#EF4444', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#EF4444' }} /> Live Classes
                </Link>
              </li>
              <li>
                <Link to="/student/tests" style={{ padding: '8px 14px', borderRadius: 10, fontSize: 14, fontWeight: 600, color: 'var(--text-muted)' }}>
                  Test Series
                </Link>
              </li>
            </>
          )}
        </ul>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            onClick={toggleTheme}
            style={{
              width: 38, height: 38, borderRadius: 10,
              background: 'var(--card)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-muted)', transition: 'var(--transition)',
            }}
            title="Toggle theme"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {user && profile ? (
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '5px 12px 5px 6px', borderRadius: 100,
                  background: 'var(--card)', border: '1px solid var(--border)',
                  cursor: 'pointer', transition: 'var(--transition)',
                  color: 'var(--text)', boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div style={{
                  width: 30, height: 30, borderRadius: '50%',
                  background: isAdmin ? 'linear-gradient(135deg, #EF4444, #F97316)' : 'var(--grad-primary)',
                  color: 'white', fontWeight: 800, fontSize: 13,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  {getFirstLetter()}
                </div>
                <span style={{ fontSize: '13px', fontWeight: 600 }} className="hidden md:block">
                  {getFirstName()}
                </span>
                {isAdmin && (
                  <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 100, background: 'rgba(239,68,68,0.18)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)' }} className="hidden md:inline-block">
                    ADMIN
                  </span>
                )}
                <ChevronDown size={14} style={{ color: 'var(--text-muted)', transition: 'transform 0.2s', transform: profileOpen ? 'rotate(180deg)' : 'none' }} />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    style={{
                      position: 'absolute', right: 0, top: 'calc(100% + 10px)',
                      background: 'var(--card)', border: '1px solid var(--border)',
                      borderRadius: 16, padding: 14, width: 248,
                      boxShadow: 'var(--shadow-lg)', zIndex: 200,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: '50%',
                        background: isAdmin ? 'linear-gradient(135deg, #EF4444, #F97316)' : 'var(--grad-primary)',
                        color: 'white', fontWeight: 800, fontSize: 16,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                      }}>
                        {getFirstLetter()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ color: 'var(--text)', fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {getCleanName()}
                        </p>
                        <span style={{
                          display: 'inline-block', marginTop: 4, padding: '2px 8px', borderRadius: 100, fontSize: 10, fontWeight: 800,
                          background: isAdmin ? 'rgba(239,68,68,0.15)' : 'rgba(124,58,237,0.15)',
                          color: isAdmin ? '#EF4444' : 'var(--primary-light)',
                          border: isAdmin ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(124,58,237,0.3)',
                        }}>
                          {isAdmin ? 'ADMIN PORTAL ONLY' : 'STUDENT PORTAL'}
                        </span>
                      </div>
                    </div>

                    {/* STRICT ISOLATION: Admin sees ONLY Admin Panel. Student sees ONLY Student Dashboard. */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {isAdmin ? (
                        <Link
                          to="/admin"
                          onClick={() => setProfileOpen(false)}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            padding: '10px 12px', borderRadius: 10,
                            color: '#EF4444', fontSize: 13, fontWeight: 700,
                            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
                          }}
                        >
                          <ShieldCheck size={16} /> Admin Control Panel
                        </Link>
                      ) : (
                        <>
                          <Link
                            to="/student"
                            onClick={() => setProfileOpen(false)}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 10,
                              padding: '10px 12px', borderRadius: 10,
                              color: 'var(--text)', fontSize: 13, fontWeight: 600,
                              background: 'rgba(124,58,237,0.08)',
                            }}
                          >
                            <LayoutDashboard size={15} style={{ color: 'var(--primary-light)' }} /> Student Dashboard
                          </Link>
                          <Link
                            to="/student/profile"
                            onClick={() => setProfileOpen(false)}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 10,
                              padding: '9px 12px', borderRadius: 10,
                              color: 'var(--text-muted)', fontSize: 13, fontWeight: 500,
                            }}
                          >
                            <User size={15} style={{ color: 'var(--primary-light)' }} /> My Profile
                          </Link>
                        </>
                      )}

                      <div style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 6 }}>
                        <button
                          onClick={handleSignOut}
                          style={{
                            width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                            padding: '9px 12px', borderRadius: 10,
                            color: '#EF4444', fontSize: 13, fontWeight: 600,
                            background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left',
                          }}
                        >
                          <LogOut size={15} /> Sign Out
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Link to="/login" className="btn-secondary" style={{ padding: '8px 16px', fontSize: 13 }}>
                Log In
              </Link>
              <Link to="/signup" className="btn-primary" style={{ padding: '8px 16px', fontSize: 13 }}>
                Join Free
              </Link>
            </div>
          )}

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            style={{
              width: 38, height: 38, borderRadius: 10,
              background: 'var(--card)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text)', cursor: 'pointer',
            }}
            className="md:hidden"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{ background: 'var(--card)', borderBottom: '1px solid var(--border)', overflow: 'hidden' }}
            className="md:hidden"
          >
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {navLinks.map(link => (
                <Link
                  key={link.label}
                  to={link.href}
                  onClick={() => setMenuOpen(false)}
                  style={{
                    padding: '10px 14px', borderRadius: 10, fontSize: 14, fontWeight: 600,
                    color: location.pathname === link.href ? 'var(--primary-light)' : 'var(--text)',
                    display: 'flex', alignItems: 'center', gap: 10,
                  }}
                >
                  <link.icon size={16} /> {link.label}
                </Link>
              ))}
              {!isAdmin && user && (
                <>
                  <Link to="/student/classes" onClick={() => setMenuOpen(false)} style={{ padding: '10px 14px', borderRadius: 10, fontSize: 14, fontWeight: 600, color: '#EF4444', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Zap size={16} /> Live Classes
                  </Link>
                  <Link to="/student/tests" onClick={() => setMenuOpen(false)} style={{ padding: '10px 14px', borderRadius: 10, fontSize: 14, fontWeight: 600, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <TestTube size={16} /> Test Series
                  </Link>
                </>
              )}
              {!user && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="btn-secondary" style={{ justifyContent: 'center' }}>Log In</Link>
                  <Link to="/signup" onClick={() => setMenuOpen(false)} className="btn-primary" style={{ justifyContent: 'center' }}>Join Free</Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
