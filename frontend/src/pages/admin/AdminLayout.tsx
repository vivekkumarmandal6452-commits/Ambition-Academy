import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, BookOpen, Layers, Video,
  Zap, FileText, BarChart2, TestTube, HelpCircle,
  Megaphone, Settings, LogOut, ChevronLeft, ChevronRight,
  Menu, X, Image as ImageIcon, Radio, ShieldCheck, Moon, Sun, HardDrive,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import AmbitionLogo from '../../components/common/AmbitionLogo';
import { DRIVE_FOLDER_URL } from '../../utils/media';

interface NavGroup {
  label: string;
  items: { label: string; href: string; icon: React.ComponentType<any>; badge?: string; highlight?: boolean }[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Command Center', href: '/admin', icon: LayoutDashboard },
      { label: 'Live Studio', href: '/admin/live-studio', icon: Radio, badge: 'REC', highlight: true },
    ],
  },
  {
    label: 'Live & Content',
    items: [
      { label: 'Live Classes', href: '/admin/classes', icon: Zap },
      { label: 'Recorded Lectures', href: '/admin/lectures', icon: Video },
      { label: 'Study Material', href: '/admin/study-material', icon: FileText },
      { label: 'Campus Gallery', href: '/admin/gallery', icon: ImageIcon },
    ],
  },
  {
    label: 'Academics',
    items: [
      { label: 'Batches & Courses', href: '/admin/batches', icon: BookOpen },
      { label: 'Subjects & Chapters', href: '/admin/subjects', icon: Layers },
      { label: 'DPP Practice Sets', href: '/admin/dpp', icon: BarChart2 },
      { label: 'Test Series', href: '/admin/tests', icon: TestTube },
    ],
  },
  {
    label: 'People & Comms',
    items: [
      { label: 'Users & Roles', href: '/admin/users', icon: Users },
      { label: 'Doubt Engine', href: '/admin/doubts', icon: HelpCircle },
      { label: 'Announcements', href: '/admin/announcements', icon: Megaphone },
      { label: 'Drive & Settings', href: '/admin/settings', icon: Settings },
    ],
  },
];

interface AdminLayoutProps {
  children: React.ReactNode;
}

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { profile, signOut } = useAuth();
  const { toggleTheme, isDark } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Brand Header */}
      <div style={{ padding: collapsed ? '18px 10px' : '18px 16px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {!collapsed && (
            <Link to="/admin" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
              <AmbitionLogo variant="icon" size={30} />
              <div>
                <p style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '0.88rem', lineHeight: 1.1 }}>Ambition Academy</p>
                <p style={{ color: '#EF4444', fontSize: 10, fontWeight: 800, letterSpacing: '0.06em' }}>MASTER ADMIN</p>
              </div>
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

        {/* Strict Isolation Indicator — NO Student Switcher */}
        {!collapsed && (
          <div style={{
            marginTop: 12, padding: '7px 10px', borderRadius: 9,
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
            display: 'flex', alignItems: 'center', gap: 7,
          }}>
            <ShieldCheck size={14} color="#EF4444" />
            <span style={{ fontSize: 10, fontWeight: 800, color: '#EF4444', letterSpacing: '0.04em' }}>
              ADMIN-ONLY WORKSPACE
            </span>
          </div>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav style={{ flex: 1, padding: '12px 8px', overflowY: 'auto' }}>
        {navGroups.map(group => (
          <div key={group.label} style={{ marginBottom: 14 }}>
            {!collapsed && (
              <p style={{ fontSize: 10, fontWeight: 800, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '0 12px', marginBottom: 6 }}>
                {group.label}
              </p>
            )}
            {group.items.map(item => {
              const isActive = item.href === '/admin'
                ? location.pathname === '/admin'
                : location.pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="sidebar-item"
                  style={{
                    marginBottom: 2,
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    background: isActive
                      ? 'linear-gradient(90deg, rgba(124,58,237,0.22) 0%, rgba(59,130,246,0.06) 100%)'
                      : item.highlight
                      ? 'rgba(239,68,68,0.08)'
                      : 'transparent',
                    color: isActive ? 'var(--primary-light)' : item.highlight ? '#F87171' : 'var(--text-muted)',
                    borderLeft: isActive ? '3px solid var(--primary)' : item.highlight ? '3px solid rgba(239,68,68,0.5)' : '3px solid transparent',
                    paddingLeft: collapsed ? 10 : 12,
                    fontWeight: isActive || item.highlight ? 700 : 500,
                  }}
                  title={collapsed ? item.label : undefined}
                >
                  <item.icon size={17} style={{ flexShrink: 0 }} />
                  {!collapsed && (
                    <>
                      <span style={{ flex: 1, fontSize: 13 }}>{item.label}</span>
                      {item.badge && (
                        <span style={{
                          fontSize: 9, fontWeight: 800, padding: '2px 6px',
                          borderRadius: 100, background: 'rgba(239,68,68,0.22)', color: '#EF4444',
                        }}>
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        ))}

        {/* Quick Drive Vault Shortcut */}
        {!collapsed && (
          <a
            href={DRIVE_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex', alignItems: 'center', gap: 9,
              margin: '6px 4px 0', padding: '10px 12px', borderRadius: 10,
              background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)',
              color: '#10B981', fontSize: 12, fontWeight: 700, textDecoration: 'none',
            }}
          >
            <HardDrive size={15} />
            <span style={{ flex: 1 }}>Drive Recording Vault</span>
          </a>
        )}
      </nav>

      {/* Footer */}
      <div style={{ padding: '12px 8px', borderTop: '1px solid var(--border)' }}>
        {!collapsed && (
          <div style={{ padding: '9px 12px', borderRadius: 12, background: 'var(--card-raised)', border: '1px solid var(--border)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: '50%',
              background: 'linear-gradient(135deg, #EF4444, #F97316)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 13, color: 'white', fontWeight: 800, flexShrink: 0,
            }}>
              {profile?.name?.[0] || 'A'}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ color: 'var(--text)', fontSize: 12, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile?.name || 'Master Admin'}
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: 10, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile?.email}
              </p>
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            onClick={toggleTheme}
            className="sidebar-item"
            style={{ justifyContent: 'center', padding: '9px', background: 'var(--card-raised)', border: '1px solid var(--border)' }}
            title="Toggle Theme"
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            onClick={handleSignOut}
            className="sidebar-item"
            style={{ flex: 1, justifyContent: collapsed ? 'center' : 'flex-start', color: 'var(--danger)', paddingLeft: collapsed ? 8 : 12 }}
          >
            <LogOut size={16} />
            {!collapsed && <span style={{ fontSize: 13, fontWeight: 600 }}>Sign Out</span>}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 68 : 262 }}
        transition={{ duration: 0.2 }}
        style={{ background: 'var(--card)', borderRight: '1px solid var(--border)', height: '100vh', position: 'sticky', top: 0, flexShrink: 0, overflow: 'hidden' }}
        className="hidden md:block"
      >
        <SidebarContent />
      </motion.aside>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Mobile TopBar */}
        <div style={{ alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--card)', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 50 }} className="md:hidden flex">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AmbitionLogo variant="icon" size={26} />
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text)', fontSize: '0.9rem' }}>Ambition Admin</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={toggleTheme} style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--card-raised)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button onClick={() => setMobileOpen(!mobileOpen)} style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--card-raised)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        <main style={{ flex: 1, minWidth: 0 }}>
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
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
              initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'spring', damping: 25 }}
              style={{ position: 'fixed', top: 0, left: 0, bottom: 0, width: 270, background: 'var(--card)', zIndex: 100 }}
              className="md:hidden"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminLayout;
