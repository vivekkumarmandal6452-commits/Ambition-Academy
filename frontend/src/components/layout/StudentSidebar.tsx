import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home, BookOpen, Video, Zap, TestTube, FileText,
  HelpCircle, Bell, User, LogOut, ChevronLeft, ChevronRight,
  BarChart2, Menu, X, Image, Sparkles, Brain, PenLine, Mic, Clock,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Avatar } from '../ui';
import AmbitionLogo from '../common/AmbitionLogo';

const navItems = [
  { label: 'Home', href: '/student', icon: Home },
  { label: 'My Batches', href: '/student/batches', icon: BookOpen },
  { label: 'Live Classes', href: '/student/classes', icon: Zap, badge: 'LIVE' },
  { label: 'Recorded Lectures', href: '/student/lectures', icon: Video },
  { label: 'Test Series', href: '/student/tests', icon: TestTube },
  { label: 'Daily Practice (DPP)', href: '/student/dpp', icon: BarChart2 },
  { label: 'Study Material', href: '/student/study-material', icon: FileText },
  { label: 'Doubt Engine', href: '/student/doubts', icon: HelpCircle },
  { label: 'Campus Gallery', href: '/student/gallery', icon: Image },
  { label: 'Announcements', href: '/student/notifications', icon: Bell },
  { label: 'My Profile', href: '/student/profile', icon: User },
];

const aiNavItems = [
  { label: 'AI Study Planner', href: '/student/ai/study-plan', icon: Sparkles },
  { label: 'AI Quiz Generator', href: '/student/ai/quiz', icon: Brain },
  { label: 'AI Smart Notes', href: '/student/ai/notes', icon: PenLine },
  { label: 'AI Viva Mode', href: '/student/ai/viva', icon: Mic },
  { label: 'Learning History', href: '/student/activity', icon: Clock },
];

const StudentSidebar: React.FC = () => {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const SidebarContent = () => (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{ padding: collapsed ? '18px 10px' : '18px 16px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {!collapsed && (
            <Link to="/student" style={{ textDecoration: 'none' }}>
              <AmbitionLogo variant="primary" size={28} showTagline={false} />
            </Link>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            style={{
              width: 28, height: 28, borderRadius: 8, background: 'var(--card-raised)',
              border: '1px solid var(--border)', display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: 'var(--text-muted)', cursor: 'pointer',
              marginLeft: collapsed ? 'auto' : 0, marginRight: collapsed ? 'auto' : 0,
            }}
            className="hidden md:flex"
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
        {!collapsed && (
          <div style={{ marginTop: 10, padding: '6px 10px', borderRadius: 8, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981' }} />
            <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--primary-light)', letterSpacing: '0.06em' }}>STUDENT LEARNING PORTAL</span>
          </div>
        )}
      </div>

      {/* Navigation — ZERO admin links (strict isolation) */}
      <nav style={{ flex: 1, padding: '12px 8px', overflowY: 'auto' }}>
        {navItems.map(item => {
          const isActive = location.pathname === item.href ||
            (item.href !== '/student' && location.pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              to={item.href}
              onClick={() => setMobileOpen(false)}
              className="sidebar-item"
              style={{
                marginBottom: 2,
                justifyContent: collapsed ? 'center' : 'flex-start',
                background: isActive ? 'linear-gradient(90deg, rgba(124,58,237,0.2) 0%, rgba(124,58,237,0.04) 100%)' : 'transparent',
                color: isActive ? 'var(--primary-light)' : 'var(--text-muted)',
                borderLeft: isActive ? '3px solid var(--primary)' : '3px solid transparent',
                paddingLeft: collapsed ? 10 : 13,
                fontWeight: isActive ? 700 : 500,
              }}
              title={collapsed ? item.label : undefined}
            >
              <item.icon size={17} style={{ flexShrink: 0, color: item.badge && !isActive ? '#EF4444' : undefined }} />
              {!collapsed && (
                <>
                  <span style={{ flex: 1, fontSize: 13 }}>{item.label}</span>
                  {item.badge && (
                    <span style={{ fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: 100, background: 'rgba(239,68,68,0.2)', color: '#EF4444' }}>
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </Link>
          );
        })}

        <div style={{ margin: '12px 0 6px', padding: collapsed ? '0 6px' : '0 10px' }}>
          {!collapsed ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
              <span style={{ fontSize: 9, fontWeight: 800, color: 'var(--primary-light)', whiteSpace: 'nowrap', padding: '2px 8px', background: 'rgba(124,58,237,0.14)', borderRadius: 10, border: '1px solid rgba(124,58,237,0.25)' }}>
                ✨ AI SARTHI
              </span>
              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            </div>
          ) : <div style={{ height: 1, background: 'var(--border)' }} />}
        </div>

        {aiNavItems.map(item => {
          const isActive = location.pathname === item.href || location.pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              to={item.href}
              onClick={() => setMobileOpen(false)}
              className="sidebar-item"
              style={{
                marginBottom: 2,
                justifyContent: collapsed ? 'center' : 'flex-start',
                background: isActive ? 'rgba(124,58,237,0.18)' : 'transparent',
                color: isActive ? 'var(--primary-light)' : 'var(--text-muted)',
                borderLeft: isActive ? '3px solid var(--primary-light)' : '3px solid transparent',
                paddingLeft: collapsed ? 10 : 13,
              }}
              title={collapsed ? item.label : undefined}
            >
              <item.icon size={17} style={{ flexShrink: 0 }} />
              {!collapsed && <span style={{ fontSize: 13 }}>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: '12px 8px', borderTop: '1px solid var(--border)' }}>
        {!collapsed && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 12, background: 'var(--card-raised)', marginBottom: 8, border: '1px solid var(--border)' }}>
            <Avatar name={profile?.name || 'S'} src={profile?.avatar_url} size={32} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ color: 'var(--text)', fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile?.name || 'Student'}
              </p>
              <p style={{ color: 'var(--primary-light)', fontSize: 10, fontWeight: 700 }}>STUDENT</p>
            </div>
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="sidebar-item"
          style={{
            width: '100%', justifyContent: collapsed ? 'center' : 'flex-start',
            color: 'var(--danger)', paddingLeft: collapsed ? 10 : 13,
          }}
        >
          <LogOut size={17} />
          {!collapsed && <span style={{ fontSize: 13, fontWeight: 600 }}>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <motion.aside
        animate={{ width: collapsed ? 68 : 256 }}
        transition={{ duration: 0.2 }}
        style={{
          background: 'var(--card)', borderRight: '1px solid var(--border)',
          height: '100vh', position: 'sticky', top: 0,
          flexShrink: 0, overflow: 'hidden',
        }}
        className="hidden md:block"
      >
        <SidebarContent />
      </motion.aside>

      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        style={{
          position: 'fixed', top: 14, left: 14, zIndex: 60,
          width: 40, height: 40, borderRadius: 10,
          background: 'var(--card)', border: '1px solid var(--border)',
          alignItems: 'center', justifyContent: 'center',
          color: 'var(--text)', cursor: 'pointer',
          boxShadow: 'var(--shadow-md)',
        }}
        className="md:hidden flex"
        aria-label="Open menu"
      >
        {mobileOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 90 }}
              className="md:hidden"
            />
            <motion.aside
              initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 25 }}
              style={{
                position: 'fixed', top: 0, left: 0, bottom: 0, width: 268,
                background: 'var(--card)', zIndex: 100,
              }}
              className="md:hidden"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default StudentSidebar;
