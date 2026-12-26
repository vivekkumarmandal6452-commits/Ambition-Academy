import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Radio, Video, VideoOff, Mic, MicOff, Monitor, Square,
  Pause, Play, Download, HardDrive, ExternalLink, Send,
  BarChart2, MessageSquare, CheckCircle, UploadCloud, Sparkles,
  Settings2, Link2, Users, Hand,
} from 'lucide-react';
import AdminLayout from './AdminLayout';
import api from '../../services/api';
import { LiveClass } from '../../types';
import { DRIVE_FOLDER_ID, DRIVE_FOLDER_URL, getJitsiEmbedUrl, getEmbedVideoUrl } from '../../utils/media';
import toast from 'react-hot-toast';
import { Spinner } from '../../components/ui';

interface ChatMsg {
  id: string;
  user_name: string;
  role: string;
  text: string;
  is_pinned?: boolean;
  created_at: string;
}

interface Poll {
  id: string;
  question: string;
  options: { label: 'A' | 'B' | 'C' | 'D'; text: string; votes: number }[];
  correct_option?: 'A' | 'B' | 'C' | 'D';
  is_active: boolean;
}

const AdminLiveStudioPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [activeClass, setActiveClass] = useState<LiveClass | null>(null);
  const [studioMode, setStudioMode] = useState<'recorder' | 'jitsi' | 'youtube'>('recorder');
  const [quality, setQuality] = useState<'1080p' | '720p' | '480p'>('1080p');
  const [fps, setFps] = useState<30 | 60>(30);
  const [driveConfig, setDriveConfig] = useState<{ configured: boolean; mode: string; folder_id: string; folder_url: string }>({
    configured: false,
    mode: 'manual_link',
    folder_id: DRIVE_FOLDER_ID,
    folder_url: DRIVE_FOLDER_URL,
  });

  // Quick class creation
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('Physics');
  const [newBatch, setNewBatch] = useState('Free Open Class');
  const [youtubeInput, setYoutubeInput] = useState('');

  // Media & Recorder state
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const [streamActive, setStreamActive] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string>('');
  const [uploadingDrive, setUploadingDrive] = useState(false);

  // Manual Drive Link attach
  const [driveLinkInput, setDriveLinkInput] = useState('');
  const [linkingDrive, setLinkingDrive] = useState(false);

  // Right panel tabs: Chat | Polls | Hands
  const [sideTab, setSideTab] = useState<'chat' | 'polls' | 'hands'>('chat');
  const [raisedHands, setRaisedHands] = useState<{ user_id: string; user_name: string; note?: string; raised_at: string }[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [polls, setPolls] = useState<Poll[]>([]);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState({ A: '', B: '', C: '', D: '' });
  const [pollCorrect, setPollCorrect] = useState<'A' | 'B' | 'C' | 'D'>('A');

  useEffect(() => {
    document.title = 'Live Broadcast & Recording Studio | Ambition Academy';
    loadInitial();
    return () => {
      stopAllMedia();
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, []);

  useEffect(() => {
    if (!activeClass) return;
    loadRoomData(activeClass.id);
    const interval = window.setInterval(() => loadRoomData(activeClass.id), 3500);
    return () => window.clearInterval(interval);
  }, [activeClass?.id]);

  const loadInitial = async () => {
    try {
      const [clsRes, drvRes] = await Promise.allSettled([
        api.get('/api/classes'),
        api.get('/api/drive/config'),
      ]);
      if (clsRes.status === 'fulfilled') {
        const list = clsRes.value.data?.data || [];
        setClasses(list);
        const paramId = searchParams.get('classId');
        const target = (paramId && list.find((c: LiveClass) => c.id === paramId))
          || list.find((c: LiveClass) => c.status === 'live')
          || list[0]
          || null;
        if (target) {
          setActiveClass(target);
          if (target.platform === 'youtube') setStudioMode('youtube');
          else setStudioMode('jitsi');
        }
      }
      if (drvRes.status === 'fulfilled' && drvRes.value.data?.data) {
        setDriveConfig(drvRes.value.data.data);
      }
    } catch {}
  };

  const loadRoomData = async (classId: string) => {
    try {
      const [chatRes, pollRes, handRes] = await Promise.allSettled([
        api.get(`/api/classes/${classId}/chat`),
        api.get(`/api/classes/${classId}/polls`),
        api.get(`/api/classes/${classId}/hands`),
      ]);
      if (chatRes.status === 'fulfilled') setChatMessages(chatRes.value.data?.data || []);
      if (pollRes.status === 'fulfilled') setPolls(pollRes.value.data?.data || []);
      if (handRes.status === 'fulfilled') setRaisedHands(handRes.value.data?.data || []);
    } catch {}
  };

  const dismissHand = async (studentId: string) => {
    if (!activeClass) return;
    await api.post(`/api/classes/${activeClass.id}/hands/${studentId}/dismiss`);
    setRaisedHands(prev => prev.filter(h => h.user_id !== studentId));
    toast.success('Student hand acknowledged');
  };

  const stopAllMedia = () => {
    mediaStreamRef.current?.getTracks().forEach(t => t.stop());
    mediaStreamRef.current = null;
    if (previewVideoRef.current) previewVideoRef.current.srcObject = null;
    setStreamActive(false);
    setIsScreenSharing(false);
  };

  const getQualityConstraints = () => {
    if (quality === '1080p') return { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: fps } };
    if (quality === '720p') return { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: fps } };
    return { width: { ideal: 854 }, height: { ideal: 480 }, frameRate: { ideal: 24 } };
  };

  const startCamera = async () => {
    try {
      stopAllMedia();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: getQualityConstraints(),
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      mediaStreamRef.current = stream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        await previewVideoRef.current.play().catch(() => {});
      }
      setStreamActive(true);
      setIsScreenSharing(false);
      setCamOn(true);
      setMicOn(true);
      toast.success(`Camera ready (${quality} HD)`);
    } catch (err: any) {
      toast.error(err?.message || 'Camera/Mic permission denied. Allow browser access to record.');
    }
  };

  const startScreenShare = async () => {
    try {
      stopAllMedia();
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { ...getQualityConstraints() } as any,
        audio: true,
      });
      // Merge microphone audio if available
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        micStream.getAudioTracks().forEach(t => displayStream.addTrack(t));
      } catch {}

      mediaStreamRef.current = displayStream;
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = displayStream;
        await previewVideoRef.current.play().catch(() => {});
      }
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (isRecording) stopRecording();
        stopAllMedia();
      });
      setStreamActive(true);
      setIsScreenSharing(true);
      toast.success('Screen sharing active — great for whiteboard & slides!');
    } catch (err: any) {
      toast.error('Screen share cancelled or blocked.');
    }
  };

  const toggleMic = () => {
    mediaStreamRef.current?.getAudioTracks().forEach(t => { t.enabled = !micOn; });
    setMicOn(!micOn);
  };

  const toggleCam = () => {
    mediaStreamRef.current?.getVideoTracks().forEach(t => { t.enabled = !camOn; });
    setCamOn(!camOn);
  };

  const startRecording = () => {
    if (!mediaStreamRef.current) {
      toast.error('First start Camera or Screen Share before recording!');
      return;
    }
    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';

      const recorder = new MediaRecorder(mediaStreamRef.current, {
        mimeType,
        videoBitsPerSecond: quality === '1080p' ? 5_000_000 : quality === '720p' ? 3_000_000 : 1_500_000,
        audioBitsPerSecond: 128_000,
      });

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        toast.success(`Recording ready (${(blob.size / (1024 * 1024)).toFixed(1)} MB) — Upload or download below!`);
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
      setIsPaused(false);
      setRecSeconds(0);
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => setRecSeconds(s => s + 1), 1000);
      toast.success('Recording started!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not start recording');
    }
  };

  // 1-click record while teaching inside Jitsi / YouTube tab (captures screen + mic audio -> Drive vault!)
  const startTabRecording = async () => {
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { ...getQualityConstraints() } as any,
        audio: true,
      });
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        micStream.getAudioTracks().forEach(t => displayStream.addTrack(t));
      } catch {}

      mediaStreamRef.current = displayStream;
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') stopRecording();
        stopAllMedia();
      });

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';

      const recorder = new MediaRecorder(displayStream, {
        mimeType,
        videoBitsPerSecond: quality === '1080p' ? 5_000_000 : quality === '720p' ? 3_000_000 : 1_500_000,
        audioBitsPerSecond: 128_000,
      });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        toast.success(`Recording saved (${(blob.size / (1024 * 1024)).toFixed(1)} MB)! Scroll down to Upload/Download for Google Drive.`);
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
      setIsPaused(false);
      setRecSeconds(0);
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => setRecSeconds(s => s + 1), 1000);
      toast.success('Recording this class tab! Pick this browser tab & tick "Share tab audio".');
    } catch {
      toast.error('Recording cancelled or screen permission denied.');
    }
  };

  const togglePauseRecording = () => {
    if (!recorderRef.current) return;
    if (isPaused) {
      recorderRef.current.resume();
      timerRef.current = window.setInterval(() => setRecSeconds(s => s + 1), 1000);
      setIsPaused(false);
    } else {
      recorderRef.current.pause();
      if (timerRef.current) window.clearInterval(timerRef.current);
      setIsPaused(true);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (timerRef.current) window.clearInterval(timerRef.current);
    setIsRecording(false);
    setIsPaused(false);
  };

  const downloadRecording = () => {
    if (!recordedBlob) return;
    const safeTitle = (activeClass?.title || 'Ambition-Live-Class').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
    const a = document.createElement('a');
    a.href = recordedUrl;
    a.download = `${safeTitle}_${new Date().toISOString().slice(0, 10)}.webm`;
    a.click();
    toast.success('Downloaded! Upload it to your opened Google Drive folder.');
  };

  const uploadRecordingToDrive = async () => {
    if (!recordedBlob) return;
    setUploadingDrive(true);
    try {
      const reader = new FileReader();
      const base64: string = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(recordedBlob);
      });

      const safeTitle = (activeClass?.title || 'Ambition-Live-Class').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
      const { data } = await api.post('/api/drive/upload-recording', {
        fileName: `${safeTitle}_${new Date().toISOString().slice(0, 10)}.webm`,
        mimeType: recordedBlob.type || 'video/webm',
        dataBase64: base64,
        classId: activeClass?.id,
        title: activeClass?.title || 'Recorded Live Class',
        subjectName: activeClass?.subject_name || newSubject,
        batchName: activeClass?.batch_name || newBatch,
        durationMinutes: Math.max(1, Math.round(recSeconds / 60)),
        publishLecture: true,
      });

      if (data?.success) {
        toast.success('Uploaded straight to Google Drive & published to students!');
        setDriveLinkInput(data.data.viewUrl || data.data.previewUrl);
        loadInitial();
      }
    } catch (err: any) {
      if (err.response?.data?.code === 'DRIVE_API_NOT_CONFIGURED') {
        toast('Server Drive OAuth not configured yet — downloading file & opening your Drive folder!', { icon: '📁', duration: 5000 });
        downloadRecording();
        window.open(driveConfig.folder_url, '_blank', 'noopener,noreferrer');
      } else {
        toast.error(err.response?.data?.error || 'Drive upload failed');
      }
    } finally {
      setUploadingDrive(false);
    }
  };

  const handleLinkDriveRecording = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = driveLinkInput.trim();
    if (!trimmed) { toast.error('Paste a Google Drive video share link'); return; }
    if (/drive\.google\.com\/drive\/folders\//i.test(trimmed)) {
      toast.error('Ye folder link hai — folder ke andar video file par Right-click → Share → "Anyone with the link (Viewer)" → Copy link karke paste karo!');
      return;
    }
    setLinkingDrive(true);
    try {
      const { data } = await api.post('/api/drive/link-recording', {
        drive_url: driveLinkInput.trim(),
        class_id: activeClass?.id,
        title: activeClass?.title || newTitle || 'Recorded Live Class',
        subject_name: activeClass?.subject_name || newSubject,
        batch_name: activeClass?.batch_name || newBatch,
        duration_minutes: Math.max(1, Math.round(recSeconds / 60) || activeClass?.duration_minutes || 60),
        publish_lecture: true,
      });
      if (data?.success) {
        toast.success('Drive recording linked & LIVE in Student Lecture Library!');
        setDriveLinkInput('');
        loadInitial();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to link Drive recording');
    } finally {
      setLinkingDrive(false);
    }
  };

  const handleCreateAndGoLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) { toast.error('Enter a class title'); return; }
    try {
      const { data } = await api.post('/api/admin/classes', {
        title: newTitle.trim(),
        subject_name: newSubject,
        batch_name: newBatch,
        platform: studioMode === 'youtube' ? 'youtube' : 'jitsi',
        meeting_url: studioMode === 'youtube' ? youtubeInput.trim() : '',
        quality,
        status: 'live',
        scheduled_at: new Date().toISOString(),
        duration_minutes: 90,
      });
      const created = data?.data;
      if (created) {
        setClasses(prev => [created, ...prev]);
        setActiveClass(created);
        setNewTitle('');
        toast.success('LIVE NOW! Students can join from Live Classes immediately.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not launch class');
    }
  };

  const toggleClassLive = async (status: 'live' | 'completed') => {
    if (!activeClass) return;
    try {
      const { data } = await api.put(`/api/admin/classes/${activeClass.id}`, { status });
      if (data?.data) {
        setActiveClass(data.data);
        setClasses(prev => prev.map(c => c.id === data.data.id ? data.data : c));
        toast.success(status === 'live' ? 'Class is now LIVE for all students!' : 'Class ended & marked completed.');
      }
    } catch {
      toast.error('Failed to update status');
    }
  };

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !chatInput.trim()) return;
    try {
      await api.post(`/api/classes/${activeClass.id}/chat`, { text: chatInput.trim() });
      setChatInput('');
      loadRoomData(activeClass.id);
    } catch { toast.error('Failed to send message'); }
  };

  const launchPoll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !pollQ.trim()) { toast.error('Enter poll question'); return; }
    try {
      await api.post(`/api/classes/${activeClass.id}/polls`, {
        question: pollQ.trim(),
        options: {
          A: pollOpts.A || 'Option A',
          B: pollOpts.B || 'Option B',
          C: pollOpts.C || 'Option C',
          D: pollOpts.D || 'Option D',
        },
        correct_option: pollCorrect,
      });
      setPollQ('');
      setPollOpts({ A: '', B: '', C: '', D: '' });
      toast.success('PW-style Live Poll launched to students!');
      loadRoomData(activeClass.id);
    } catch { toast.error('Failed to launch poll'); }
  };

  const closePoll = async (pollId: string) => {
    if (!activeClass) return;
    await api.post(`/api/classes/${activeClass.id}/polls/${pollId}/close`);
    loadRoomData(activeClass.id);
  };

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
  };

  return (
    <AdminLayout>
      <div style={{ padding: '20px 24px', maxWidth: 1460, margin: '0 auto' }}>
        {/* Studio Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <span className="badge badge-live" style={{ fontSize: 11 }}>
                <Radio size={12} /> {activeClass?.status === 'live' ? 'ON AIR' : 'STUDIO READY'}
              </span>
              <span className="badge badge-success" style={{ fontSize: 11 }}>
                <HardDrive size={12} /> DRIVE VAULT LINKED
              </span>
            </div>
            <h1 style={{ color: 'var(--text)', fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.6rem' }}>
              Live Broadcast & Drive Recording Studio
            </h1>
          </div>

          {/* Class selector + Go Live button */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={activeClass?.id || ''}
              onChange={e => {
                const found = classes.find(c => c.id === e.target.value) || null;
                setActiveClass(found);
              }}
              className="input-field"
              style={{ width: 260, padding: '9px 12px', fontSize: 13 }}
            >
              {classes.length === 0 && <option value="">No classes yet</option>}
              {classes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.status === 'live' ? '🔴 ' : c.status === 'scheduled' ? '⏰ ' : '✅ '}
                  {c.title.slice(0, 36)}
                </option>
              ))}
            </select>

            {activeClass && activeClass.status !== 'live' && (
              <button onClick={() => toggleClassLive('live')} className="btn-primary" style={{ background: '#EF4444', padding: '10px 18px', fontSize: 13 }}>
                <Radio size={15} /> Go Live Now
              </button>
            )}
            {activeClass && activeClass.status === 'live' && (
              <button onClick={() => toggleClassLive('completed')} className="btn-secondary" style={{ borderColor: '#EF4444', color: '#EF4444', padding: '10px 18px', fontSize: 13 }}>
                <Square size={14} /> End Live Class
              </button>
            )}
          </div>
        </div>

        {/* Mode Switcher */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          {[
            { id: 'recorder', label: '🎥 Camera / Screen + Record', sub: 'Built-in MediaRecorder' },
            { id: 'jitsi', label: '👥 Interactive HD Classroom', sub: 'Zero-config Jitsi Meet' },
            { id: 'youtube', label: '📡 YouTube Live / OBS', sub: 'Adaptive 1080p60' },
          ].map(m => (
            <button
              key={m.id}
              onClick={() => setStudioMode(m.id as any)}
              style={{
                padding: '10px 16px', borderRadius: 12, cursor: 'pointer', textAlign: 'left',
                background: studioMode === m.id ? 'rgba(124,58,237,0.18)' : 'var(--card)',
                border: studioMode === m.id ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                color: 'var(--text)',
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 700, display: 'block' }}>{m.label}</span>
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{m.sub}</span>
            </button>
          ))}

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Settings2 size={15} color="var(--text-muted)" />
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Quality:</span>
            {(['1080p', '720p', '480p'] as const).map(q => (
              <button
                key={q}
                onClick={() => setQuality(q)}
                style={{
                  padding: '5px 10px', borderRadius: 8, fontSize: 11, fontWeight: 800, cursor: 'pointer',
                  background: quality === q ? 'var(--primary)' : 'var(--card)',
                  color: quality === q ? 'white' : 'var(--text-muted)',
                  border: '1px solid var(--border)',
                }}
              >
                {q}
              </button>
            ))}
            <button
              onClick={() => setFps(fps === 60 ? 30 : 60)}
              style={{
                padding: '5px 9px', borderRadius: 8, fontSize: 11, fontWeight: 800, cursor: 'pointer',
                background: fps === 60 ? 'rgba(16,185,129,0.2)' : 'var(--card)',
                color: fps === 60 ? '#10B981' : 'var(--text-muted)',
                border: '1px solid var(--border)',
              }}
              title="Toggle 30/60 FPS"
            >
              {fps}fps
            </button>
          </div>
        </div>

        {/* Main Studio Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 18, alignItems: 'start' }} className="studio-grid">
          {/* LEFT: Broadcast Stage + Recording + Quick Launcher */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ overflow: 'hidden', padding: 0, border: isRecording ? '2px solid #EF4444' : '1px solid var(--border)' }}>
              {/* Stage Header */}
              <div style={{ padding: '10px 16px', background: 'var(--card-raised)', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {isRecording && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#EF4444', color: 'white', fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 100 }}>
                      ● {isPaused ? 'PAUSED' : 'REC'} {formatTimer(recSeconds)}
                    </span>
                  )}
                  <span style={{ color: 'var(--text)', fontSize: 13, fontWeight: 700 }}>
                    {activeClass?.title || 'Select or Create a Live Class'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {studioMode !== 'recorder' && (
                    !isRecording ? (
                      <button onClick={startTabRecording} style={{ background: '#EF4444', color: 'white', padding: '5px 12px', borderRadius: 8, fontSize: 11, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        ● Record This Class
                      </button>
                    ) : (
                      <button onClick={() => { stopRecording(); stopAllMedia(); }} style={{ background: '#334155', color: 'white', padding: '5px 12px', borderRadius: 8, fontSize: 11, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Square size={11} /> Stop Recording ({formatTimer(recSeconds)})
                      </button>
                    )
                  )}
                  <span style={{ color: 'var(--primary-light)', fontSize: 11, fontWeight: 700 }}>{quality} HD</span>
                </div>
              </div>

              {/* Stage Viewport */}
              <div style={{ background: '#050508', aspectRatio: '16/9', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {studioMode === 'recorder' && (
                  <>
                    <video
                      ref={previewVideoRef}
                      muted
                      playsInline
                      style={{ width: '100%', height: '100%', objectFit: 'contain', display: streamActive ? 'block' : 'none' }}
                    />
                    {!streamActive && (
                      <div style={{ textAlign: 'center', padding: 32 }}>
                        <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(124,58,237,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                          <Video size={32} color="var(--primary-light)" />
                        </div>
                        <p style={{ color: 'white', fontWeight: 800, fontSize: '1.1rem', marginBottom: 6 }}>
                          Ready to Record Your Live Class
                        </p>
                        <p style={{ color: '#94A3B8', fontSize: 13, marginBottom: 20, maxWidth: 420 }}>
                          Start Camera or Share Screen (slides/whiteboard). Hit Record to capture HD WebM and archive it into your Google Drive folder.
                        </p>
                        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                          <button onClick={startCamera} className="btn-primary">
                            <Video size={16} /> Start Camera ({quality})
                          </button>
                          <button onClick={startScreenShare} className="btn-secondary">
                            <Monitor size={16} /> Share Screen / Board
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {studioMode === 'jitsi' && (
                  <iframe
                    src={getJitsiEmbedUrl(
                      activeClass?.meeting_url || activeClass?.room_name || 'AmbitionAcademy-Live-Room',
                      'Faculty (Ambition Academy)',
                      true
                    )}
                    title="Ambition HD Interactive Classroom"
                    allow="camera; microphone; fullscreen; display-capture; autoplay"
                    style={{ width: '100%', height: '100%', border: 'none' }}
                  />
                )}

                {studioMode === 'youtube' && (
                  activeClass?.meeting_url || youtubeInput ? (
                    <iframe
                      src={getEmbedVideoUrl(youtubeInput || activeClass?.meeting_url, { autoplay: false })}
                      title="YouTube Live Preview"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      style={{ width: '100%', height: '100%', border: 'none' }}
                    />
                  ) : sideTab === 'hands' ? (
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p style={{ fontSize: 12, fontWeight: 800, color: '#F59E0B' }}>✋ Raised Hands Queue ({raisedHands.length})</p>
                {raisedHands.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', marginTop: 40 }}>
                    No student has raised a hand right now.
                  </p>
                ) : raisedHands.map(h => (
                  <div key={h.user_id} style={{ padding: 12, borderRadius: 12, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{h.user_name}</p>
                      {h.note && <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.note}</p>}
                      <p style={{ fontSize: 10, color: 'var(--text-faint)' }}>{new Date(h.raised_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <button onClick={() => dismissHand(h.user_id)} className="btn-secondary" style={{ padding: '5px 10px', fontSize: 11, color: '#10B981' }}>
                      Done ✓
                    </button>
                  </div>
                ))}
              </div>
            ) : (
                    <div style={{ textAlign: 'center', padding: 32, color: '#94A3B8' }}>
                      <Radio size={36} color="#EF4444" style={{ margin: '0 auto 12px' }} />
                      <p style={{ color: 'white', fontWeight: 700, marginBottom: 8 }}>Paste YouTube Live URL below to preview & stream</p>
                      <input
                        type="url"
                        value={youtubeInput}
                        onChange={e => setYoutubeInput(e.target.value)}
                        placeholder="https://youtube.com/live/..."
                        className="input-field"
                        style={{ maxWidth: 420, margin: '0 auto' }}
                      />
                    </div>
                  )
                )}
              </div>

              {/* Studio Controls Bar */}
              {studioMode === 'recorder' && (
                <div style={{ padding: '14px 16px', background: 'var(--card-raised)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={startCamera} className="btn-secondary" style={{ padding: '8px 14px', fontSize: 12 }}>
                      <Video size={14} /> Camera
                    </button>
                    <button onClick={startScreenShare} className="btn-secondary" style={{ padding: '8px 14px', fontSize: 12, borderColor: isScreenSharing ? 'var(--primary)' : undefined }}>
                      <Monitor size={14} /> Screen
                    </button>
                    {streamActive && (
                      <>
                        <button onClick={toggleMic} className="btn-secondary" style={{ padding: '8px 12px', color: micOn ? '#10B981' : '#EF4444' }} title="Toggle Mic">
                          {micOn ? <Mic size={15} /> : <MicOff size={15} />}
                        </button>
                        <button onClick={toggleCam} className="btn-secondary" style={{ padding: '8px 12px', color: camOn ? '#10B981' : '#EF4444' }} title="Toggle Camera">
                          {camOn ? <Video size={15} /> : <VideoOff size={15} />}
                        </button>
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {!isRecording ? (
                      <button onClick={startRecording} className="btn-primary" style={{ background: '#EF4444', padding: '9px 18px', fontSize: 13 }}>
                        ● Start Recording
                      </button>
                    ) : sideTab === 'hands' ? (
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p style={{ fontSize: 12, fontWeight: 800, color: '#F59E0B' }}>✋ Raised Hands Queue ({raisedHands.length})</p>
                {raisedHands.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', marginTop: 40 }}>
                    No student has raised a hand right now.
                  </p>
                ) : raisedHands.map(h => (
                  <div key={h.user_id} style={{ padding: 12, borderRadius: 12, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{h.user_name}</p>
                      {h.note && <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.note}</p>}
                      <p style={{ fontSize: 10, color: 'var(--text-faint)' }}>{new Date(h.raised_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <button onClick={() => dismissHand(h.user_id)} className="btn-secondary" style={{ padding: '5px 10px', fontSize: 11, color: '#10B981' }}>
                      Done ✓
                    </button>
                  </div>
                ))}
              </div>
            ) : (
                      <>
                        <button onClick={togglePauseRecording} className="btn-secondary" style={{ padding: '9px 14px', fontSize: 13 }}>
                          {isPaused ? <><Play size={14} /> Resume</> : <><Pause size={14} /> Pause</>}
                        </button>
                        <button onClick={stopRecording} className="btn-primary" style={{ background: '#334155', padding: '9px 16px', fontSize: 13 }}>
                          <Square size={14} /> Stop & Save
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Recorded Video Preview + Google Drive Upload Vault */}
            <div className="card" style={{ padding: 20, border: '1px solid rgba(16,185,129,0.35)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(16,185,129,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <HardDrive size={19} color="#10B981" />
                  </div>
                  <div>
                    <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: 15 }}>Google Drive Recording Vault</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                      Target Folder: <code style={{ color: '#10B981' }}>{driveConfig.folder_id}</code>
                    </p>
                  </div>
                </div>
                <a
                  href={driveConfig.folder_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                  style={{ padding: '7px 12px', fontSize: 12, color: '#10B981', borderColor: 'rgba(16,185,129,0.35)' }}
                >
                  Open Drive Folder <ExternalLink size={13} />
                </a>
              </div>

              {recordedUrl && (
                <div style={{ marginBottom: 16, padding: 14, borderRadius: 14, background: 'var(--card-raised)', border: '1px solid var(--border)' }}>
                  <p style={{ color: '#10B981', fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
                    <CheckCircle size={13} style={{ display: 'inline', marginRight: 5 }} />
                    NEW RECORDING READY ({recordedBlob ? `${(recordedBlob.size / (1024 * 1024)).toFixed(2)} MB` : ''})
                  </p>
                  <video src={recordedUrl} controls style={{ width: '100%', maxHeight: 240, borderRadius: 10, background: '#000', marginBottom: 12 }} />
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button onClick={uploadRecordingToDrive} disabled={uploadingDrive} className="btn-primary" style={{ background: '#10B981', fontSize: 13, padding: '10px 16px' }}>
                      {uploadingDrive ? <Spinner size={15} /> : <UploadCloud size={15} />}
                      {driveConfig.configured ? 'Auto-Upload to Google Drive' : 'Upload to Drive Folder'}
                    </button>
                    <button onClick={downloadRecording} className="btn-secondary" style={{ fontSize: 13, padding: '10px 16px' }}>
                      <Download size={15} /> Download .webm
                    </button>
                  </div>
                </div>
              )}

              {/* Attach Drive Share Link -> Embed in Student Player */}
              <form onSubmit={handleLinkDriveRecording} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
                  <Link2 size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
                  <input
                    type="url"
                    value={driveLinkInput}
                    onChange={e => setDriveLinkInput(e.target.value)}
                    placeholder="Paste Google Drive file link (https://drive.google.com/file/d/.../view)"
                    className="input-field"
                    style={{ paddingLeft: 38, padding: '10px 12px 10px 38px', fontSize: 13 }}
                  />
                </div>
                <button type="submit" disabled={linkingDrive} className="btn-primary" style={{ fontSize: 13, padding: '10px 18px' }}>
                  {linkingDrive ? <Spinner size={15} /> : <Sparkles size={15} />}
                  Publish Recording
                </button>
              </form>
              <p style={{ color: 'var(--text-faint)', fontSize: 11, marginTop: 8 }}>
                Tip: Upload your recorded video inside the linked Drive folder, set sharing to &ldquo;Anyone with the link → Viewer&rdquo;, paste the link above — it auto-converts to an embedded PW-style lecture player!
              </p>
            </div>

            {/* Instant New Live Class Launcher */}
            <div className="card" style={{ padding: 20 }}>
              <h3 style={{ color: 'var(--text)', fontWeight: 800, fontSize: 15, marginBottom: 12 }}>
                ⚡ Launch Brand New Live Class Instantly
              </h3>
              <form onSubmit={handleCreateAndGoLive} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <input type="text" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Class title (e.g. Rotational Motion L-05)" className="input-field" style={{ fontSize: 13, padding: '10px 12px' }} />
                <select value={newSubject} onChange={e => setNewSubject(e.target.value)} className="input-field" style={{ fontSize: 13, padding: '10px 12px' }}>
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                  <option value="Biology">Biology</option>
                  <option value="Science">Science</option>
                </select>
                <input type="text" value={newBatch} onChange={e => setNewBatch(e.target.value)} placeholder="Batch Name" className="input-field" style={{ fontSize: 13, padding: '10px 12px' }} />
                <button type="submit" className="btn-primary" style={{ justifyContent: 'center', background: '#EF4444', fontSize: 13, padding: '10px 16px' }}>
                  <Radio size={15} /> Create & Go Live
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT: Real-time Chat, Live Polls & Raised Hands Panel */}
          <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: 640 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', borderBottom: '1px solid var(--border)' }}>
              <button
                onClick={() => setSideTab('chat')}
                style={{
                  padding: '12px 6px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                  background: sideTab === 'chat' ? 'rgba(124,58,237,0.16)' : 'transparent',
                  color: sideTab === 'chat' ? 'var(--primary-light)' : 'var(--text-muted)',
                  borderBottom: sideTab === 'chat' ? '2px solid var(--primary)' : '2px solid transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                }}
              >
                <MessageSquare size={14} /> Chat
              </button>
              <button
                onClick={() => setSideTab('polls')}
                style={{
                  padding: '12px 6px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                  background: sideTab === 'polls' ? 'rgba(124,58,237,0.16)' : 'transparent',
                  color: sideTab === 'polls' ? 'var(--primary-light)' : 'var(--text-muted)',
                  borderBottom: sideTab === 'polls' ? '2px solid var(--primary)' : '2px solid transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                }}
              >
                <BarChart2 size={14} /> Polls
              </button>
              <button
                onClick={() => setSideTab('hands')}
                style={{
                  padding: '12px 6px', fontSize: 12, fontWeight: 700, cursor: 'pointer',
                  background: sideTab === 'hands' ? 'rgba(245,158,11,0.16)' : 'transparent',
                  color: sideTab === 'hands' ? '#F59E0B' : 'var(--text-muted)',
                  borderBottom: sideTab === 'hands' ? '2px solid #F59E0B' : '2px solid transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                }}
              >
                <Hand size={14} /> Hands {raisedHands.length > 0 && <span style={{ background: '#F59E0B', color: '#000', borderRadius: 100, padding: '0 6px', fontSize: 10, fontWeight: 900 }}>{raisedHands.length}</span>}
              </button>
            </div>

            {sideTab === 'chat' ? (
              <>
                <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {chatMessages.map(msg => (
                    <div
                      key={msg.id}
                      style={{
                        padding: '8px 11px', borderRadius: 10,
                        background: msg.role === 'admin' ? 'rgba(245,158,11,0.12)' : 'var(--card-raised)',
                        border: msg.role === 'admin' ? '1px solid rgba(245,158,11,0.3)' : '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span style={{ fontSize: 11, fontWeight: 800, color: msg.role === 'admin' ? '#F59E0B' : 'var(--primary-light)' }}>
                          {msg.user_name} {msg.role === 'admin' ? '★ FACULTY' : ''}
                        </span>
                        <span style={{ fontSize: 10, color: 'var(--text-faint)' }}>
                          {new Date(msg.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.4 }}>{msg.text}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendChat} style={{ padding: 12, borderTop: '1px solid var(--border)', display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    placeholder="Broadcast announcement or reply..."
                    className="input-field"
                    style={{ fontSize: 13, padding: '9px 12px' }}
                  />
                  <button type="submit" className="btn-primary" style={{ padding: '9px 14px' }}>
                    <Send size={15} />
                  </button>
                </form>
              </>
            ) : sideTab === 'hands' ? (
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p style={{ fontSize: 12, fontWeight: 800, color: '#F59E0B' }}>✋ Raised Hands Queue ({raisedHands.length})</p>
                {raisedHands.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', marginTop: 40 }}>
                    No student has raised a hand right now.
                  </p>
                ) : raisedHands.map(h => (
                  <div key={h.user_id} style={{ padding: 12, borderRadius: 12, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{h.user_name}</p>
                      {h.note && <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{h.note}</p>}
                      <p style={{ fontSize: 10, color: 'var(--text-faint)' }}>{new Date(h.raised_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <button onClick={() => dismissHand(h.user_id)} className="btn-secondary" style={{ padding: '5px 10px', fontSize: 11, color: '#10B981' }}>
                      Done ✓
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Create Poll Form */}
                <form onSubmit={launchPoll} style={{ padding: 14, borderRadius: 12, background: 'var(--card-raised)', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <p style={{ fontSize: 12, fontWeight: 800, color: 'var(--text)' }}>Launch PW-Style Live Poll</p>
                  <input type="text" value={pollQ} onChange={e => setPollQ(e.target.value)} placeholder="Question (e.g. Which law explains flux?)" className="input-field" style={{ fontSize: 12, padding: '8px 10px' }} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {(['A', 'B', 'C', 'D'] as const).map(k => (
                      <input key={k} type="text" value={pollOpts[k]} onChange={e => setPollOpts(p => ({ ...p, [k]: e.target.value }))} placeholder={`Option ${k}`} className="input-field" style={{ fontSize: 12, padding: '7px 9px' }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <select value={pollCorrect} onChange={e => setPollCorrect(e.target.value as any)} className="input-field" style={{ width: 120, fontSize: 12, padding: '6px 8px' }}>
                      <option value="A">Correct: A</option>
                      <option value="B">Correct: B</option>
                      <option value="C">Correct: C</option>
                      <option value="D">Correct: D</option>
                    </select>
                    <button type="submit" className="btn-primary" style={{ padding: '7px 14px', fontSize: 12 }}>Launch Poll</button>
                  </div>
                </form>

                {/* Active & Past Polls */}
                {polls.map(poll => {
                  const total = poll.options.reduce((s, o) => s + o.votes, 0);
                  return (
                    <motion.div key={poll.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ padding: 12, borderRadius: 12, background: 'var(--card-raised)', border: poll.is_active ? '1px solid var(--primary)' : '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span className={`badge badge-${poll.is_active ? 'live' : 'info'}`} style={{ fontSize: 9 }}>
                          {poll.is_active ? 'ACTIVE POLL' : 'CLOSED'}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Users size={11} /> {total} votes
                        </span>
                      </div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>{poll.question}</p>
                      {poll.options.map(opt => {
                        const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
                        const isCorrect = opt.label === poll.correct_option;
                        return (
                          <div key={opt.label} style={{ marginBottom: 6 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 2 }}>
                              <span style={{ color: isCorrect ? '#10B981' : 'var(--text)', fontWeight: 600 }}>
                                {opt.label}. {opt.text} {isCorrect ? '✓' : ''}
                              </span>
                              <span style={{ color: 'var(--text-muted)' }}>{pct}% ({opt.votes})</span>
                            </div>
                            <div style={{ height: 5, background: 'var(--border)', borderRadius: 4, overflow: 'hidden' }}>
                              <div style={{ width: `${pct}%`, height: '100%', background: isCorrect ? '#10B981' : 'var(--primary)' }} />
                            </div>
                          </div>
                        );
                      })}
                      {poll.is_active && (
                        <button onClick={() => closePoll(poll.id)} className="btn-secondary" style={{ width: '100%', justifyContent: 'center', padding: '6px', fontSize: 11, marginTop: 6 }}>
                          Close Poll
                        </button>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminLiveStudioPage;
