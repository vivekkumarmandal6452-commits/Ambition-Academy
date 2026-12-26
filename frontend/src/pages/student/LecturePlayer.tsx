import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Play, CheckCircle, MessageSquare, ChevronLeft, HardDrive, ExternalLink, AlertTriangle } from 'lucide-react';
import { progressService } from '../../services';
import api from '../../services/api';
import { getEmbedVideoUrl, isDirectVideoFile, isDriveUrl, canEmbedInIframe, getExternalOpenUrl } from '../../utils/media';
import toast from 'react-hot-toast';

const LecturePlayer: React.FC = () => {
  const { lectureId } = useParams<{ lectureId: string }>();
  const [lectures, setLectures] = useState<any[]>([]);
  const [currentLecture, setCurrentLecture] = useState<any | null>(null);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'description' | 'discussion'>('description');

  useEffect(() => {
    loadLectures();
  }, [lectureId]);

  const loadLectures = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/content/lectures');
      const list = data?.data || [];
      setLectures(list);
      const found = list.find((l: any) => l.id === lectureId) || list[0] || null;
      setCurrentLecture(found);
      if (found?.id) {
        const prog = await progressService.getLectureProgress(found.id).catch(() => null);
        setCompleted(Boolean(prog?.is_completed));
      }
    } finally {
      setLoading(false);
    }
  };

  const markComplete = async () => {
    if (!currentLecture) return;
    await progressService.saveProgress({
      lecture_id: currentLecture.id,
      watched_seconds: (currentLecture.duration_minutes || 45) * 60,
      duration_seconds: (currentLecture.duration_minutes || 45) * 60,
      is_completed: true,
    });
    setCompleted(true);
    toast.success('Lecture marked as completed!');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <div style={{ padding: '12px 20px', background: 'var(--card)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <Link to="/student/lectures" style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, fontWeight: 600 }}>
          <ChevronLeft size={16} /> Back to Lectures
        </Link>
        <span style={{ color: 'var(--border)' }}>|</span>
        <span style={{ color: 'var(--text)', fontSize: 14, fontWeight: 700, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {currentLecture?.title || 'Recorded Lecture Player'}
        </span>
        {currentLecture?.is_drive_recording && (
          <span className="badge badge-success"><HardDrive size={11} /> GOOGLE DRIVE</span>
        )}
        {completed && (
          <span className="badge badge-primary"><CheckCircle size={12} /> Completed</span>
        )}
      </div>

      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px' }} className="player-grid">
        <div>
          <div style={{ background: '#000', position: 'relative', aspectRatio: '16/9' }}>
            {loading ? (
              <div className="skeleton" style={{ width: '100%', height: '100%', borderRadius: 0 }} />
            ) : currentLecture?.video_url ? (
              isDirectVideoFile(currentLecture.video_url) ? (
                <video src={currentLecture.video_url} controls autoPlay style={{ width: '100%', height: '100%' }} />
              ) : canEmbedInIframe(currentLecture.video_url) ? (
                <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <iframe
                    src={getEmbedVideoUrl(currentLecture.video_url)}
                    title={currentLecture.title}
                    style={{ width: '100%', flex: 1, border: 'none' }}
                    allow="autoplay; fullscreen"
                    allowFullScreen
                  />
                  {isDriveUrl(currentLecture.video_url) && (
                    <div style={{ padding: '7px 14px', background: '#111827', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#94A3B8' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <AlertTriangle size={12} color="#F59E0B" />
                        403 error? Make sure Drive file is shared as &ldquo;Anyone with the link → Viewer&rdquo;.
                      </span>
                      <a href={getExternalOpenUrl(currentLecture.video_url)} target="_blank" rel="noopener noreferrer" style={{ color: '#10B981', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        Open in Drive <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center', color: '#E2E8F0' }}>
                  <p>This link cannot be embedded directly inside the player (causes 403).</p>
                  <a href={getExternalOpenUrl(currentLecture.video_url)} target="_blank" rel="noopener noreferrer" className="btn-primary">
                    Open Recording in New Tab <ExternalLink size={14} />
                  </a>
                </div>
              )
            ) : (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                <Play size={48} style={{ opacity: 0.4 }} />
              </div>
            )}
          </div>

          <div style={{ padding: '22px 26px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
              <div>
                <span className="badge badge-primary" style={{ marginBottom: 8 }}>{currentLecture?.subject_name || 'Lecture'}</span>
                <h2 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '1.25rem' }}>{currentLecture?.title}</h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>{currentLecture?.batch_name} • {currentLecture?.instructor_name}</p>
              </div>
              {!completed && currentLecture && (
                <button onClick={markComplete} className="btn-primary" style={{ padding: '9px 16px', fontSize: 13 }}>
                  <CheckCircle size={15} /> Mark Complete
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--border)', marginBottom: 14 }}>
              {(['description', 'discussion'] as const).map(tab => (
                <button key={tab} onClick={() => setActiveTab(tab)} style={{
                  padding: '8px 14px', fontSize: 13, fontWeight: 700, textTransform: 'capitalize', background: 'none',
                  color: activeTab === tab ? 'var(--primary-light)' : 'var(--text-muted)',
                  borderBottom: activeTab === tab ? '2px solid var(--primary)' : '2px solid transparent',
                }}>
                  {tab}
                </button>
              ))}
            </div>
            {activeTab === 'description' ? (
              <p style={{ color: 'var(--text-muted)', lineHeight: 1.7, fontSize: 14 }}>
                {currentLecture?.description || 'Watch the complete lecture carefully and note down key formulas.'}
              </p>
            ) : (
              <Link to="/student/doubts" className="btn-secondary" style={{ display: 'inline-flex' }}>
                <MessageSquare size={15} /> Ask a Doubt to Faculty
              </Link>
            )}
          </div>
        </div>

        <div style={{ borderLeft: '1px solid var(--border)', background: 'var(--card)', overflowY: 'auto' }}>
          <div style={{ padding: 16, borderBottom: '1px solid var(--border)' }}>
            <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: '0.95rem' }}>Lecture Playlist ({lectures.length})</h3>
          </div>
          <div style={{ padding: 10 }}>
            {lectures.map((lec, i) => (
              <Link
                key={lec.id}
                to={`/student/lecture/${lec.id}`}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, marginBottom: 4,
                  background: lec.id === currentLecture?.id ? 'rgba(124,58,237,0.16)' : 'transparent',
                  borderLeft: lec.id === currentLecture?.id ? '3px solid var(--primary)' : '3px solid transparent',
                  textDecoration: 'none',
                }}
              >
                <Play size={14} color={lec.id === currentLecture?.id ? 'var(--primary-light)' : 'var(--text-faint)'} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: lec.id === currentLecture?.id ? 'var(--text)' : 'var(--text-muted)', fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {i + 1}. {lec.title}
                  </p>
                  <p style={{ color: 'var(--text-faint)', fontSize: 11 }}>{lec.subject_name} • {lec.duration_minutes}m</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LecturePlayer;
