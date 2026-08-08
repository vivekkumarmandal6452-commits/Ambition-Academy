import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, X, Moon, Sun, ChevronDown, BookOpen,
  Users, Zap, TestTube, Image,
  LayoutDashboard, User, LogOut
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import AmbitionLogo from '../common/AmbitionLogo';

const navLinks = [
  { label: 'Courses', href: '/courses', icon: BookOpen },
  { label: 'Batches', href: '/batches', icon: Users },
  { label: 'Live Classes', href: '/batches', icon: Zap },
  { label: 'Test Series', href: '/batches', icon: TestTube },
  { label: 'Gallery', href: '/gallery', icon: Image },
];

const Navbar: React.FC = () => {
  const { user, profile, signOut } = useAuth();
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

  // Clean Display Name helpers — strips numbers and long handles to show clean names only
  const getCleanName = () => {
    const rawName = profile?.name || '';
    if (rawName && !rawName.includes('@')) {
      let clean = rawName.replace(/[0-9]/g, '').trim();
      if (clean.toLowerCase().includes('vivek')) return 'Vivek';
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    }
    const rawEmail = profile?.email || (user as any)?.email || '';
    if (rawEmail && rawEmail.includes('@')) {
      let handle = rawEmail.split('@')[0].replace(/[0-9_.-]/g, '').trim();
      if (handle.toLowerCase().includes('vivek')) return 'Vivek';
      if (!handle) handle = 'Student';
      return handle.charAt(0).toUpperCase() + handle.slice(1);
    }
    return 'Student';
  };

  const getFirstName = () => {
    const full = getCleanName();
    const firstWord = full.split(' ')[0];
    if (firstWord.length > 10) {
      if (firstWord.toLowerCase().includes('vivek')) return 'Vivek';
      return firstWord.slice(0, 8);
    }
    return firstWord;
  };

  const getFirstLetter = () => {
    const name = getCleanName();
    return name.charAt(0).toUpperCase() || 'V';
  };

  const isAdmin = profile?.role === 'admin' || (profile?.email || '').includes('admin');

  return (
    <header
      className="glass"
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        borderBottom: `1px solid var(--border)`,
      }}
    >
      <nav style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* Logo */}
        <Link to="/" style={{ textDecoration: 'none' }}>
          <AmbitionLogo variant="primary" size={34} showTagline={false} />
        </Link>

        {/* Desktop Nav Links */}
        <ul style={{ display: 'flex', alignItems: 'center', gap: 4, listStyle: 'none', margin: 0, padding: 0 }} className="hidden md:flex">
          {navLinks.map(link => (
            <li key={link.label}>
              <Link
                to={link.href}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: '14px',
                  fontWeight: 500,
                  color: location.pathname === link.href ? 'var(--primary-light)' : 'var(--text-muted)',
                  transition: 'var(--transition)',
                  textDecoration: 'none',
                  display: 'block',
                }}
                className="hover:text-white"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Right Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'var(--card)',
              border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-muted)',
              transition: 'var(--transition)',
            }}
            title="Toggle theme"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {user ? (
            <div style={{ position: 'relative' }}>
              {/* Profile Pill Button — Shows FIRST LETTER avatar and FIRST NAME only! */}
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '5px 12px 5px 6px', borderRadius: 100,
                  background: 'var(--card)', border: '1px solid var(--border)',
                  cursor: 'pointer', transition: 'var(--transition)',
                  color: 'var(--text)', boxShadow: 'var(--shadow-sm)',
                }}
                className="hover:border-primary/50"
              >
                <div style={{
                  width: 30, height: 30, borderRadius: '50%',
                  background: 'var(--grad-primary)', color: 'white',
                  fontWeight: 800, fontSize: 13, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}>
                  {getFirstLetter()}
                </div>
                <span style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '-0.01em' }} className="hidden md:block">
                  {getFirstName()}
                </span>
                {isAdmin ? (
                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 100, background: 'rgba(239,68,68,0.2)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.3)' }} className="hidden md:inline-block">
                    ADMIN
                  </span>
                ) : null}
                <ChevronDown size={14} style={{ color: 'var(--text-muted)', transition: 'transform 0.2s', transform: profileOpen ? 'rotate(180deg)' : 'none' }} />
              </button>

              {/* Premium Profile Dropdown Card */}
              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                    transition={{ duration: 0.18 }}
                    style={{
                      position: 'absolute', right: 0, top: 'calc(100% + 10px)',
                      background: 'var(--card)', border: '1px solid var(--border)',
                      borderRadius: 16, padding: '14px', width: 240,
                      boxShadow: 'var(--shadow-lg)', zIndex: 200,
                    }}
                  >
                    {/* Header info — single uppercase first letter avatar & clean name */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
                      <div style={{
                        width: 40, height: 40, borderRadius: '50%',
                        background: 'var(--grad-primary)', color: 'white',
                        fontWeight: 800, fontSize: 16, display: 'flex',
                        alignItems: 'center', justifyContent: 'center', flexShrink: 0
                      }}>
                        {getFirstLetter()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ color: 'var(--text)', fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {getCleanName()}
                        </p>
                        <span style={{
                          display: 'inline-block', marginTop: 4, padding: '2px 8px', borderRadius: 100, fontSize: 10, fontWeight: 700,
                          background: isAdmin ? 'rgba(239,68,68,0.15)' : 'rgba(124,58,237,0.15)',
                          color: isAdmin ? '#EF4444' : 'var(--primary-light)',
                          border: isAdmin ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(124,58,237,0.3)',
                        }}>
                          {isAdmin ? 'ADMIN ACCESS' : 'STUDENT'}
                        </span>
                      </div>
                    </div>

                    {/* Navigation items */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setProfileOpen(false)}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 10,
                            padding: '9px 12px', borderRadius: 10,
                            color: '#EF4444', fontSize: 13, fontWeight: 600,
                            textDecoration: 'none', transition: 'var(--transition)',
                            background: 'rgba(239,68,68,0.08)',
                          }}
                        >
                          <LayoutDashboard size={15} /> Admin Dashboard
                        </Link>
                      )}

                      <Link
                        to="/student"
                        onClick={() => setProfileOpen(false)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '9px 12px', borderRadius: 10,
                          color: 'var(--text)', fontSize: 13, fontWeight: 500,
                          textDecoration: 'none', transition: 'var(--transition)',
                        }}
                        className="hover:bg-primary/10"
                      >
                        <LayoutDashboard size={15} style={{ color: 'var(--primary-light)' }} /> Student Dashboard
                      </Link>

                      <Link
                        to="/student/profile"
                        onClick={() => setProfileOpen(false)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '9px 12px', borderRadius: 10,
                          color: 'var(--text)', fontSize: 13, fontWeight: 500,
                          textDecoration: 'none', transition: 'var(--transition)',
                        }}
                        className="hover:bg-primary/10"
                      >
                        <User size={15} style={{ color: 'var(--primary-light)' }} /> My Profile
                      </Link>

                      <div style={{ borderTop: '1px solid var(--border)', marginTop: 6, paddingTop: 6 }}>
                        <button
                          onClick={handleSignOut}
                          style={{
                            width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                            padding: '9px 12px', borderRadius: 10,
                            color: '#EF4444', fontSize: 13, fontWeight: 500,
                            background: 'none', border: 'none', cursor: 'pointer',
                            transition: 'var(--transition)', textAlign: 'left',
                          }}
                          className="hover:bg-danger/10"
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
              <Link to="/login" className="btn-secondary" style={{ padding: '7px 14px', fontSize: 13 }}>
                Log In
              </Link>
              <Link to="/signup" className="btn-primary" style={{ padding: '7px 14px', fontSize: 13 }}>
                Sign Up
              </Link>
            </div>
          )}

          {/* Mobile Menu Button — ONLY visible on screens <768px */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            style={{
              width: 36, height: 36, borderRadius: 10,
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

      {/* Mobile Nav Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              background: 'var(--card)', borderBottom: '1px solid var(--border)',
              overflow: 'hidden',
            }}
            className="md:hidden"
          >
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {navLinks.map(link => (
                <Link
                  key={link.label}
                  to={link.href}
                  onClick={() => setMenuOpen(false)}
                  style={{
                    padding: '10px 14px', borderRadius: 10,
                    fontSize: 14, fontWeight: 500,
                    color: location.pathname === link.href ? 'var(--primary-light)' : 'var(--text)',
                    background: location.pathname === link.href ? 'var(--primary-glow)' : 'transparent',
                    textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10,
                  }}
                >
                  <link.icon size={16} /> {link.label}
                </Link>
              ))}

              {!user && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="btn-secondary" style={{ justifyContent: 'center' }}>
                    Log In
                  </Link>
                  <Link to="/signup" onClick={() => setMenuOpen(false)} className="btn-primary" style={{ justifyContent: 'center' }}>
                    Sign Up
                  </Link>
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
