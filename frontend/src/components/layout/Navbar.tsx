import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, X, Moon, Sun, ChevronDown, BookOpen,
  Users, Zap, TestTube, LogIn, UserPlus, Image,
  LayoutDashboard, User, Sparkles, Clock, Shield, LogOut
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Avatar } from '../ui';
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

  // Clean Display Name helper — prevents long email strings from cluttering the navbar
  const getDisplayName = () => {
    const rawName = profile?.name || '';
    if (rawName && !rawName.includes('@')) {
      return rawName.split(' ')[0];
    }
    const rawEmail = profile?.email || (user as any)?.email || '';
    if (rawEmail) {
      const handle = rawEmail.split('@')[0];
      return handle.charAt(0).toUpperCase() + handle.slice(1);
    }
    return 'Account';
  };

  const getFullName = () => {
    const rawName = profile?.name || '';
    if (rawName && !rawName.includes('@')) return rawName;
    const rawEmail = profile?.email || (user as any)?.email || '';
    if (rawEmail) {
      const handle = rawEmail.split('@')[0];
      return handle.charAt(0).toUpperCase() + handle.slice(1);
    }
    return 'Ambition Student';
  };

  const getEmailDisplay = () => {
    return profile?.email || (user as any)?.email || '';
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
              {/* Profile Pill Button */}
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
                <Avatar name={getFullName()} src={profile?.avatar_url} size={30} />
                <span style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '-0.01em' }} className="hidden md:block">
                  {getDisplayName()}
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
                      borderRadius: 16, padding: '14px', width: 250,
                      boxShadow: 'var(--shadow-lg)', zIndex: 200,
                    }}
                  >
                    {/* Header info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
                      <Avatar name={getFullName()} src={profile?.avatar_url} size={40} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ color: 'var(--text)', fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {getFullName()}
                        </p>
                        <p style={{ color: 'var(--text-muted)', fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {getEmailDisplay()}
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

                    {/* Navigation Items */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <Link
                        to="/student"
                        onClick={() => setProfileOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, fontSize: 13, color: 'var(--text)', textDecoration: 'none', fontWeight: 500, transition: 'var(--transition)' }}
                        className="hover:bg-primary/10"
                      >
                        <LayoutDashboard size={15} style={{ color: 'var(--primary-light)' }} />
                        <span>My Dashboard</span>
                      </Link>

                      <Link
                        to="/student/batches"
                        onClick={() => setProfileOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, fontSize: 13, color: 'var(--text)', textDecoration: 'none', fontWeight: 500, transition: 'var(--transition)' }}
                        className="hover:bg-primary/10"
                      >
                        <BookOpen size={15} style={{ color: '#3B82F6' }} />
                        <span>My Batches & Courses</span>
                      </Link>

                      <Link
                        to="/student/ai/study-plan"
                        onClick={() => setProfileOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, fontSize: 13, color: 'var(--text)', textDecoration: 'none', fontWeight: 500, transition: 'var(--transition)' }}
                        className="hover:bg-primary/10"
                      >
                        <Sparkles size={15} style={{ color: '#A855F7' }} />
                        <span>AI Study Tools</span>
                      </Link>

                      <Link
                        to="/student/activity"
                        onClick={() => setProfileOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, fontSize: 13, color: 'var(--text)', textDecoration: 'none', fontWeight: 500, transition: 'var(--transition)' }}
                        className="hover:bg-primary/10"
                      >
                        <Clock size={15} style={{ color: '#10B981' }} />
                        <span>Activity & History</span>
                      </Link>

                      <Link
                        to="/student/profile"
                        onClick={() => setProfileOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, fontSize: 13, color: 'var(--text)', textDecoration: 'none', fontWeight: 500, transition: 'var(--transition)' }}
                        className="hover:bg-primary/10"
                      >
                        <User size={15} style={{ color: 'var(--text-muted)' }} />
                        <span>Profile & Settings</span>
                      </Link>

                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setProfileOpen(false)}
                          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 8, fontSize: 13, color: 'var(--primary-light)', textDecoration: 'none', fontWeight: 600, background: 'rgba(124,58,237,0.1)', marginTop: 4 }}
                        >
                          <Shield size={15} style={{ color: 'var(--primary-light)' }} />
                          <span>Admin Control Panel</span>
                        </Link>
                      )}
                    </div>

                    <div style={{ borderTop: '1px solid var(--border)', margin: '8px 0 6px 0' }} />

                    {/* Sign Out Button */}
                    <button
                      onClick={handleSignOut}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                        padding: '9px 12px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                        color: 'var(--danger)', background: 'transparent', cursor: 'pointer',
                        transition: 'var(--transition)',
                      }}
                      className="hover:bg-danger/10"
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <>
              <Link to="/login" className="btn-secondary hidden md:flex" style={{ padding: '8px 16px', fontSize: 14 }}>
                <LogIn size={15} /> Login
              </Link>
              <Link to="/signup" className="btn-primary hidden md:flex" style={{ padding: '8px 16px', fontSize: 14 }}>
                <UserPlus size={15} /> Sign Up
              </Link>
            </>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'var(--card)', border: '1px solid var(--border)',
              alignItems: 'center', justifyContent: 'center',
              color: 'var(--text-muted)',
            }}
            className="md:hidden flex"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              borderTop: '1px solid var(--border)',
              background: 'var(--card)',
              padding: '16px 24px',
            }}
          >
            {navLinks.map(link => (
              <Link key={link.label} to={link.href} onClick={() => setMenuOpen(false)}
                style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', color: 'var(--text-muted)', textDecoration: 'none', fontSize: 15 }}
              >
                <link.icon size={16} />
                {link.label}
              </Link>
            ))}
            {!user && (
              <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                <Link to="/login" className="btn-secondary" style={{ flex: 1, justifyContent: 'center', padding: '10px' }}>Login</Link>
                <Link to="/signup" className="btn-primary" style={{ flex: 1, justifyContent: 'center', padding: '10px' }}>Sign Up</Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
