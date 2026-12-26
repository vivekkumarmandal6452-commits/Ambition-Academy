import { Request, Response } from 'express';
import { supabaseAdmin } from '../config/supabase';
import { sendSuccess, sendError, sendPaginated, getPagination } from '../utils/response';
import { classStore } from '../store/classStore';
import { liveRoomStore } from '../store/liveRoomStore';
import { toDrivePreviewUrl, extractDriveFileId } from '../utils/drive';

// GET /api/classes
export const getLiveClasses = async (req: Request, res: Response) => {
  try {
    const { page, limit, offset } = getPagination(req.query.page as string, req.query.limit as string);
    const { batch_id, status } = req.query;

    classStore.autoUpdateStatuses();

    const localClasses = classStore.getAll({
      status: status as string | undefined,
      batch_id: batch_id as string | undefined,
    });

    let dbClasses: any[] = [];
    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase')) {
        let query = supabaseAdmin
          .from('live_classes')
          .select(`*, batches(id, title, slug), subjects(id, name), profiles!live_classes_instructor_id_fkey(id, name)`)
          .order('scheduled_at', { ascending: true })
          .range(offset, offset + limit - 1);
        if (batch_id) query = query.eq('batch_id', batch_id);
        if (status) query = query.eq('status', status);
        const { data } = await query;
        if (data) dbClasses = data;
      }
    } catch {}

    const dbIds = new Set(dbClasses.map(c => c.id));
    const combined = [...localClasses.filter(c => !dbIds.has(c.id)), ...dbClasses];

    sendPaginated(res, combined.slice(0, limit), page, limit, combined.length);
  } catch {
    const local = classStore.getAll();
    sendPaginated(res, local, 1, 20, local.length);
  }
};

// GET /api/classes/:id
export const getLiveClassById = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const local = classStore.getById(id);
    if (local) { sendSuccess(res, local); return; }

    const { data, error } = await supabaseAdmin
      .from('live_classes')
      .select(`*, batches(id, title, slug), subjects(id, name), profiles!live_classes_instructor_id_fkey(id, name)`)
      .eq('id', id)
      .single();

    if (error || !data) { sendError(res, 'Class not found', 404); return; }
    sendSuccess(res, data);
  } catch {
    sendError(res, 'Failed to fetch class', 500);
  }
};

// POST /api/admin/classes — create live class
export const createLiveClass = async (req: Request, res: Response) => {
  try {
    const {
      title, description, meeting_url, scheduled_at,
      duration_minutes, batch_id, batch_name,
      subject_name, instructor_name, platform = 'jitsi',
      quality = '1080p', thumbnail_url, status = 'scheduled', recording_url,
    } = req.body;

    if (!title) {
      sendError(res, 'title is required', 400);
      return;
    }

    const finalRecording = recording_url ? toDrivePreviewUrl(recording_url) : undefined;
    const driveId = recording_url ? extractDriveFileId(recording_url) || undefined : undefined;

    const newClass = classStore.add({
      title,
      description,
      meeting_url: meeting_url || '',
      recording_url: finalRecording,
      drive_file_id: driveId,
      scheduled_at: scheduled_at || new Date().toISOString(),
      duration_minutes: Number(duration_minutes) || 60,
      status,
      batch_id,
      batch_name: batch_name || 'All Batches',
      subject_name: subject_name || 'General',
      instructor_name: instructor_name || req.user?.name || 'Faculty',
      platform,
      quality,
      thumbnail_url,
    });

    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase')) {
        await supabaseAdmin.from('live_classes').insert({
          id: newClass.id,
          title: newClass.title,
          meeting_url: newClass.meeting_url,
          scheduled_at: newClass.scheduled_at,
          duration_minutes: newClass.duration_minutes,
          status: newClass.status,
          batch_id: newClass.batch_id,
        });
      }
    } catch {}

    sendSuccess(res, newClass, 'Live class created!', 201);
  } catch (err: any) {
    sendError(res, err?.message || 'Failed to create live class', 500);
  }
};

// PUT /api/admin/classes/:id
export const updateLiveClass = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const updates = { ...req.body };

    if (updates.recording_url) {
      updates.drive_file_id = extractDriveFileId(updates.recording_url) || updates.drive_file_id;
      updates.drive_view_url = updates.recording_url;
      updates.recording_url = toDrivePreviewUrl(updates.recording_url);
    }

    const updated = classStore.update(id, updates);
    if (!updated) {
      sendError(res, 'Class not found', 404);
      return;
    }

    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase')) {
        await supabaseAdmin.from('live_classes').update(updates).eq('id', id);
      }
    } catch {}

    sendSuccess(res, updated, 'Class updated!');
  } catch (err: any) {
    sendError(res, err?.message || 'Failed to update class', 500);
  }
};

// DELETE /api/admin/classes/:id
export const deleteLiveClass = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    classStore.delete(id);
    liveRoomStore.clearMessages(id);
    try { await supabaseAdmin.from('live_classes').delete().eq('id', id); } catch {}
    sendSuccess(res, null, 'Class deleted');
  } catch (err: any) {
    sendError(res, err?.message || 'Failed to delete', 500);
  }
};

// ──────────────── LIVE CLASS CHAT & POLLS ────────────────
export const getClassChat = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  sendSuccess(res, liveRoomStore.getMessages(id));
};

export const postClassChat = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const text = String(req.body.text || '').trim();
  if (!text) {
    sendError(res, 'Message cannot be empty', 400);
    return;
  }
  const msg = liveRoomStore.addMessage({
    class_id: id,
    user_id: req.user?.id || 'guest',
    user_name: req.user?.name || req.user?.email?.split('@')[0] || 'Student',
    role: req.user?.role || 'student',
    text: text.slice(0, 600),
    is_pinned: req.user?.role === 'admin' && Boolean(req.body.is_pinned),
  });
  sendSuccess(res, msg, 'Message sent', 201);
};

export const getClassPolls = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  sendSuccess(res, liveRoomStore.getPolls(id));
};

export const createClassPoll = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const { question, options, correct_option } = req.body;
  if (!question) {
    sendError(res, 'Poll question is required', 400);
    return;
  }
  const poll = liveRoomStore.createPoll(
    id,
    String(question),
    options || { A: 'Option A', B: 'Option B', C: 'Option C', D: 'Option D' },
    correct_option
  );
  sendSuccess(res, poll, 'Live poll launched!', 201);
};

export const voteClassPoll = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const pollId = String(req.params.pollId);
  const choice = String(req.body.choice || '').toUpperCase() as 'A' | 'B' | 'C' | 'D';
  if (!['A', 'B', 'C', 'D'].includes(choice)) {
    sendError(res, 'Invalid poll choice', 400);
    return;
  }
  const poll = liveRoomStore.votePoll(id, pollId, req.user?.id || String(req.body.voter_id || 'anon'), choice);
  if (!poll) {
    sendError(res, 'Poll not found or closed', 404);
    return;
  }
  sendSuccess(res, poll, 'Vote recorded');
};

export const closeClassPoll = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const pollId = String(req.params.pollId);
  const poll = liveRoomStore.closePoll(id, pollId);
  if (!poll) {
    sendError(res, 'Poll not found', 404);
    return;
  }
  sendSuccess(res, poll, 'Poll closed');
};

// ──────────────── RAISE HAND QUEUE ────────────────
export const getRaisedHands = async (req: Request, res: Response) => {
  sendSuccess(res, liveRoomStore.getRaisedHands(String(req.params.id)));
};

export const toggleRaiseHand = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const result = liveRoomStore.toggleHand(
    id,
    req.user!.id,
    req.user!.name || req.user!.email.split('@')[0] || 'Student',
    req.body?.note
  );
  sendSuccess(res, result, result.raised ? 'Hand raised!' : 'Hand lowered');
};

export const dismissRaisedHand = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const studentId = String(req.params.studentId);
  sendSuccess(res, liveRoomStore.dismissHand(id, studentId), 'Dismissed');
};
