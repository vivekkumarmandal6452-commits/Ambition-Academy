import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Image as ImageIcon, Calendar, X, Eye } from 'lucide-react';
import api from '../../services/api';

interface GalleryItem {
  id: string;
  title: string;
  image_url: string;
  category: string;
  description?: string;
  created_at: string;
}

const defaultFallbackImg = 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80';

const GalleryPage: React.FC = () => {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);

  useEffect(() => {
    fetchGallery();
  }, []);

  const fetchGallery = async () => {
    try {
      const { data } = await api.get('/api/gallery');
      if (data.success && Array.isArray(data.data) && data.data.length > 0) {
        setItems(data.data);
      } else {
        setItems(getDefaultGallery());
      }
    } catch {
      setItems(getDefaultGallery());
    } finally {
      setLoading(false);
    }
  };

  const getDefaultGallery = (): GalleryItem[] => [
    { id: 'gal_1', title: 'Top Rankers Felicitations 2026', category: 'Events', description: 'Celebrating our top 10 JEE & NEET Rankers with awards and scholarships.', image_url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80', created_at: new Date().toISOString() },
    { id: 'gal_2', title: 'Smart Interactive Classroom', category: 'Infrastructure', description: 'State-of-the-art digital smart boards for crystal-clear concept visualization.', image_url: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=800&q=80', created_at: new Date().toISOString() },
    { id: 'gal_3', title: 'Physics & Chemistry Practical Lab', category: 'Labs', description: 'Hands-on practical experiments guided by experienced senior faculty.', image_url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?auto=format&fit=crop&w=800&q=80', created_at: new Date().toISOString() },
    { id: 'gal_4', title: '1-on-1 Doubt Clearing Counter', category: 'Academic', description: 'Dedicated daily doubt sessions with subject experts.', image_url: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=800&q=80', created_at: new Date().toISOString() },
    { id: 'gal_5', title: 'Quiet Study Library & Resource Center', category: 'Infrastructure', description: '24/7 quiet reading room equipped with 10,000+ reference books.', image_url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=800&q=80', created_at: new Date().toISOString() },
    { id: 'gal_6', title: 'Annual Sports & Cultural Meet', category: 'Events', description: 'Fostering overall personality development and teamwork among students.', image_url: 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=800&q=80', created_at: new Date().toISOString() },
  ];

  const categories = ['All', ...Array.from(new Set(items.map(i => i.category || 'General')))];

  const filteredItems = activeCategory === 'All'
    ? items
    : items.filter(i => (i.category || 'General') === activeCategory);

  return (
    <div style={{ padding: '100px 0 60px', minHeight: '80vh' }}>
      <div className="container">
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <span className="badge badge-primary" style={{ marginBottom: 12 }}>
            <ImageIcon size={14} /> Campus & Activity Gallery
          </span>
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--text)', marginBottom: 12 }}>
            Life at <span className="grad-text">Ambition Academy</span>
          </h1>
          <p style={{ color: 'var(--text-muted)', maxWidth: 600, margin: '0 auto', fontSize: '1.05rem', lineHeight: 1.6 }}>
            Explore our interactive classrooms, student celebrations, rankers felicitations, and state-of-the-art learning environment.
          </p>
        </div>

        {/* Category Filters */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 40 }}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              style={{
                padding: '8px 18px',
                borderRadius: 100,
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'var(--transition)',
                background: activeCategory === cat ? 'var(--primary)' : 'var(--card)',
                color: activeCategory === cat ? 'white' : 'var(--text-muted)',
                border: activeCategory === cat ? '1px solid var(--primary)' : '1px solid var(--border)',
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Photo Grid */}
        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 24 }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 260, borderRadius: 16 }} />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="card" style={{ padding: 48, textAlign: 'center' }}>
            <ImageIcon size={40} style={{ color: 'var(--text-faint)', margin: '0 auto 12px' }} />
            <p style={{ color: 'var(--text-muted)', fontSize: 16 }}>No photos in this category yet.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 24 }}>
            {filteredItems.map(item => (
              <motion.div
                key={item.id}
                className="card"
                style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', cursor: 'pointer' }}
                whileHover={{ y: -6 }}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => setSelectedItem(item)}
              >
                <div style={{ height: 220, overflow: 'hidden', position: 'relative' }}>
                  <img
                    src={item.image_url}
                    alt={item.title}
                    onError={(e) => { (e.target as HTMLImageElement).src = defaultFallbackImg; }}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.5s ease' }}
                    className="hover:scale-105"
                  />
                  <span style={{
                    position: 'absolute', top: 12, left: 12,
                    background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)',
                    color: 'white', fontSize: 12, fontWeight: 700,
                    padding: '4px 10px', borderRadius: 100,
                  }}>
                    {item.category || 'Gallery'}
                  </span>
                  <div style={{
                    position: 'absolute', bottom: 12, right: 12,
                    background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)',
                    color: 'white', padding: 6, borderRadius: '50%',
                  }}>
                    <Eye size={16} />
                  </div>
                </div>

                <div style={{ padding: 20, flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <h3 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '1.05rem', marginBottom: 6 }}>
                    {item.title}
                  </h3>
                  {item.description && (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.6, flex: 1, marginBottom: 12 }}>
                      {item.description}
                    </p>
                  )}
                  <p style={{ color: 'var(--text-faint)', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
                    <Calendar size={13} /> {item.created_at ? new Date(item.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Ambition Campus'}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Preview Modal */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(10px)',
              zIndex: 300, display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: 24,
            }}
            onClick={() => setSelectedItem(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{
                maxWidth: 800, width: '100%', background: 'var(--card)',
                borderRadius: 20, overflow: 'hidden', border: '1px solid var(--border)',
                position: 'relative', boxShadow: 'var(--shadow-lg)',
              }}
              onClick={e => e.stopPropagation()}
            >
              <button
                onClick={() => setSelectedItem(null)}
                style={{
                  position: 'absolute', top: 16, right: 16, width: 36, height: 36,
                  borderRadius: '50%', background: 'rgba(0,0,0,0.6)', color: 'white',
                  border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  zIndex: 10,
                }}
              >
                <X size={20} />
              </button>

              <div style={{ maxHeight: 500, overflow: 'hidden', background: '#000' }}>
                <img
                  src={selectedItem.image_url}
                  alt={selectedItem.title}
                  onError={(e) => { (e.target as HTMLImageElement).src = defaultFallbackImg; }}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', maxHeight: 500 }}
                />
              </div>

              <div style={{ padding: 24 }}>
                <span className="badge badge-primary" style={{ marginBottom: 8 }}>
                  {selectedItem.category || 'Gallery'}
                </span>
                <h2 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem', marginBottom: 8 }}>
                  {selectedItem.title}
                </h2>
                {selectedItem.description && (
                  <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.6 }}>
                    {selectedItem.description}
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GalleryPage;
