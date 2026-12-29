import { Request, Response } from 'express';
import { supabaseAdmin } from '../config/supabase';
import { sendSuccess, sendError, sendPaginated, getPagination } from '../utils/response';
import { batchStore } from '../store/batchStore';
import { classStore } from '../store/classStore';
import { notesStore } from '../store/notesStore';
import { enrollmentStore } from '../store/enrollmentStore';
import { contentStore } from '../store/contentStore';
import { userStore } from '../store/userStore';
import { aiStore } from '../ai/ai.store';
import { getDriveAuthStatus, toDrivePreviewUrl, extractDriveFileId } from '../utils/drive';

const isSupabaseReady = () =>
  Boolean(process.env.SUPABASE_URL) &&
  Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) &&
  !process.env.SUPABASE_SERVICE_ROLE_KEY!.includes('your-supabase');

// ──────────────── DASHBOARD ────────────────
export const getAdminDashboard = async (req: Request, res: Response) => {
  try {
    let dbStudents = 0, dbBatches = 0, dbLectures = 0, dbEnrollments = 0;
    let dbRecentStudents: any[] = [];
    let dbRevenue = 0;

    if (isSupabaseReady()) {
      const results = await Promise.allSettled([
        supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'student'),
        supabaseAdmin.from('batches').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('lectures').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('enrollments').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('profiles').select('id, name, email, created_at').eq('role', 'student').order('created_at', { ascending: false }).limit(5),
        supabaseAdmin.from('enrollments').select('amount_paid').eq('payment_status', 'paid').eq('status', 'active'),
      ]);
      const getValue = (r: PromiseSettledResult<any>, d: any) => (r.status === 'fulfilled' ? r.value : d);
      dbStudents = getValue(results[0], { count: 0 }).count || 0;
      dbBatches = getValue(results[1], { count: 0 }).count || 0;
      dbLectures = getValue(results[2], { count: 0 }).count || 0;
      dbEnrollments = getValue(results[3], { count: 0 }).count || 0;
      dbRecentStudents = getValue(results[4], { data: [] }).data || [];
      const paidEnrollments = getValue(results[5], { data: [] }).data || [];
      dbRevenue = paidEnrollments.reduce((s: number, e: any) => s + (e.amount_paid || 0), 0);
    }

    const totalStudents = Math.max(dbStudents, userStore.countByRole('student'));
    const totalBatches = Math.max(dbBatches, batchStore.getAll().length);
    const totalLectures = Math.max(dbLectures, contentStore.getLectures().length);
    const totalEnrollments = Math.max(dbEnrollments, enrollmentStore.getAll().length);
    const allClasses = classStore.getAll();
    const liveClasses = allClasses.filter(c => c.status === 'live').length;
    const recentStudents = dbRecentStudents.length > 0 ? dbRecentStudents : userStore.getAll({ role: 'student' }).slice(0, 6);
    const upcomingClasses = allClasses.filter(c => c.status === 'live' || c.status === 'scheduled').slice(0, 6);
    const recentRecordings = contentStore.getLectures().slice(0, 4);
    const pendingDoubts = contentStore.getDoubts({ status: 'pending' }).length;
    const totalNotes = notesStore.getAll().length;
    const driveStatus = getDriveAuthStatus();

    const localRevenue = enrollmentStore.getRevenue();
    const recentPurchases = enrollmentStore.getRecentPurchases(5);
    const aiTestStats = aiStore.getTestAttemptStats();
    const totalRevenue = Math.max(localRevenue, dbRevenue);

    sendSuccess(res, {
      stats: {
        total_students: totalStudents,
        total_batches: totalBatches,
        total_lectures: totalLectures,
        total_enrollments: totalEnrollments,
        live_classes: liveClasses,
        total_revenue: totalRevenue,
        ai_tests_total: aiTestStats.total,
        ai_tests_completed: aiTestStats.completed,
        pending_doubts: pendingDoubts,
        total_notes: totalNotes,
        total_dpps: contentStore.getDpps().length,
      },
      recent_students: recentStudents,
      upcoming_classes: upcomingClasses,
      recent_recordings: recentRecordings,
      recent_purchases: recentPurchases,
      drive_status: driveStatus,
      storage_mode: isSupabaseReady() ? 'supabase' : 'local_disk',
    });
  } catch {
    sendError(res, 'Failed to fetch dashboard data', 500);
  }
};

// ──────────────── REVENUE & PURCHASES ────────────────
export const getAdminRevenue = async (req: Request, res: Response) => {
  try {
    const localRevenue = enrollmentStore.getRevenue();
    const allEnrollments = enrollmentStore.getAll();
    const paidEnrollments = allEnrollments.filter(e => e.payment_status === 'paid');
    const freeEnrollments = allEnrollments.filter(e => e.payment_status === 'free');

    // Try to get DB-level paid enrollments too
    let dbPaid: any[] = [];
    if (isSupabaseReady()) {
      try {
        const { data } = await supabaseAdmin
          .from('enrollments')
          .select('student_id, batch_id, amount_paid, payment_status, enrolled_at')
          .eq('payment_status', 'paid');
        if (data) dbPaid = data;
      } catch {}
    }

    const totalDbRevenue = dbPaid.reduce((s, e) => s + (e.amount_paid || 0), 0);
    const totalRevenue = Math.max(localRevenue, totalDbRevenue);

    // Batch-wise revenue breakdown
    const batchRevenue: Record<string, { title: string; count: number; revenue: number }> = {};
    for (const e of [...paidEnrollments, ...dbPaid]) {
      const batchId = e.batch_id;
      const batch = batchStore.getById(batchId);
      const title = e.batches?.title || batch?.title || `Batch ${batchId.slice(-6)}`;
      if (!batchRevenue[batchId]) batchRevenue[batchId] = { title, count: 0, revenue: 0 };
      batchRevenue[batchId].count++;
      batchRevenue[batchId].revenue += e.amount_paid || 0;
    }

    sendSuccess(res, {
      total_revenue: totalRevenue,
      paid_enrollments: paidEnrollments.length + dbPaid.length,
      free_enrollments: freeEnrollments.length,
      total_enrollments: allEnrollments.length,
      batch_revenue: Object.values(batchRevenue).sort((a, b) => b.revenue - a.revenue),
      recent_purchases: enrollmentStore.getRecentPurchases(20),
    });
  } catch {
    sendError(res, 'Failed to fetch revenue data', 500);
  }
};

export const getAdminPurchases = async (req: Request, res: Response) => {
  try {
    const { page, limit, offset } = getPagination(req.query.page as string, req.query.limit as string);
    const { status, batch_id, search } = req.query;

    let purchases = enrollmentStore.getAll();

    // Try DB too
    try {
      const { data } = await supabaseAdmin
        .from('enrollments')
        .select('*, profiles!enrollments_student_id_fkey(name, email), batches(title)')
        .order('enrolled_at', { ascending: false });
      if (data && data.length > 0) {
        const dbIds = new Set(data.map((d: any) => d.id));
        const localOnly = purchases.filter(p => !dbIds.has(p.id));
        purchases = [...data, ...localOnly];
      }
    } catch {}

    if (status) purchases = purchases.filter(p => p.payment_status === status);
    if (batch_id) purchases = purchases.filter(p => p.batch_id === batch_id);
    if (search) {
      const s = String(search).toLowerCase();
      purchases = purchases.filter(p =>
        (p as any).profiles?.name?.toLowerCase().includes(s) ||
        (p as any).batches?.title?.toLowerCase().includes(s)
      );
    }

    const total = purchases.length;
    const paginated = purchases.slice(offset, offset + limit);
    sendPaginated(res, paginated, page, limit, total);
  } catch {
    sendError(res, 'Failed to fetch purchases', 500);
  }
};

// ──────────────── STUDENT DETAIL PAGE ────────────────
export const getStudentDetail = async (req: Request, res: Response) => {
  try {
    const { studentId: _sid } = req.params;
    const studentId = String(_sid);

    // Profile
    let profile: any = userStore.getById(studentId) || null;
    if (profile) {
      const { passwordHash: _, ...safe } = profile;
      profile = safe;
    }
    if (isSupabaseReady()) {
      try {
        const { data } = await supabaseAdmin.from('profiles').select('*').eq('id', studentId).single();
        if (data) profile = data;
      } catch {}
    }

    // Enrollments
    const localEnrollments = enrollmentStore.getByStudent(studentId);
    let dbEnrollments: any[] = [];
    if (isSupabaseReady()) {
      try {
        const { data } = await supabaseAdmin
          .from('enrollments')
          .select('*, batches(id, title, target_exam, price)')
          .eq('student_id', studentId)
          .order('enrolled_at', { ascending: false });
        if (data) dbEnrollments = data;
      } catch {}
    }
    const dbBatchIds = new Set(dbEnrollments.map((e: any) => e.batch_id));
    const allEnrollments = [...dbEnrollments, ...localEnrollments.filter(e => !dbBatchIds.has(e.batch_id))];

    // Test attempts (from Supabase regular tests)
    let testAttempts: any[] = [];
    if (isSupabaseReady()) {
      try {
        const { data } = await supabaseAdmin
          .from('test_attempts')
          .select('*, tests(title, total_marks)')
          .eq('student_id', studentId)
          .order('started_at', { ascending: false });
        if (data) testAttempts = data;
      } catch {}
    }

    // AI Summary
    const aiSummary = aiStore.getStudentAISummary(studentId);
    const aiTestHistory = aiStore.getStudentTestAttempts(studentId);

    // Purchases (paid enrollments)
    const purchases = allEnrollments.filter((e: any) => e.payment_status === 'paid');
    const totalPaid = purchases.reduce((s: number, e: any) => s + (e.amount_paid || 0), 0);

    sendSuccess(res, {
      profile,
      enrollments: allEnrollments,
      test_attempts: testAttempts,
      purchases,
      total_paid: totalPaid,
      ai_summary: aiSummary,
      ai_test_history: aiTestHistory.slice(0, 20),
    });
  } catch {
    sendError(res, 'Failed to fetch student detail', 500);
  }
};

// ──────────────── ADMIN AI TEST ANALYTICS ────────────────
export const getAdminAITestAnalytics = async (req: Request, res: Response) => {
  try {
    const stats = aiStore.getTestAttemptStats();
    const allAttempts = aiStore.getAllTestAttempts();

    // Per-student summary
    const studentMap: Record<string, { attempts: number; completed: number; avg_accuracy: number }> = {};
    for (const a of allAttempts) {
      if (!studentMap[a.user_id]) studentMap[a.user_id] = { attempts: 0, completed: 0, avg_accuracy: 0 };
      studentMap[a.user_id].attempts++;
      if (a.status === 'completed') {
        studentMap[a.user_id].completed++;
        studentMap[a.user_id].avg_accuracy = Math.round(
          (studentMap[a.user_id].avg_accuracy + (a.accuracy || 0)) / 2
        );
      }
    }

    sendSuccess(res, {
      ...stats,
      student_count: Object.keys(studentMap).length,
      top_subjects: Object.entries(stats.by_subject)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([subject, count]) => ({ subject, count })),
      top_topics: Object.entries(stats.by_topic)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([topic, count]) => ({ topic, count })),
    });
  } catch {
    sendError(res, 'Failed to fetch AI test analytics', 500);
  }
};

// ──────────────── USERS ────────────────
export const getUsers = async (req: Request, res: Response) => {
  try {
    const { page, limit, offset } = getPagination(req.query.page as string, req.query.limit as string);
    const { role, search } = req.query;

    const localUsers = userStore.getAll({
      role: role as string | undefined,
      search: search as string | undefined,
    });

    let dbUsers: any[] = [];
    if (isSupabaseReady()) {
      let query = supabaseAdmin
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      if (role) query = query.eq('role', role);
      if (search) query = query.ilike('name', `%${search}%`);
      const { data } = await query;
      if (data) dbUsers = data;
    }

    const dbEmails = new Set(dbUsers.map(u => (u.email || '').toLowerCase()));
    const combined = [...dbUsers, ...localUsers.filter(u => !dbEmails.has(u.email.toLowerCase()))]
      .sort((a: any, b: any) =>
        new Date(b.last_login_at || b.updated_at || b.created_at).getTime() -
        new Date(a.last_login_at || a.updated_at || a.created_at).getTime()
      );
    const total = combined.length;
    res.json({
      success: true,
      data: combined.slice(offset, offset + limit),
      storage_mode: isSupabaseReady() ? 'supabase' : 'local_disk',
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch {
    const fallback = userStore.getAll();
    sendPaginated(res, fallback, 1, 20, fallback.length);
  }
};

export const updateUserRole = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { role, is_active } = req.body;

    const localUpdated = userStore.update(id, {
      ...(role !== undefined ? { role } : {}),
      ...(is_active !== undefined ? { is_active } : {}),
    });

    if (isSupabaseReady()) {
      const { data } = await supabaseAdmin
        .from('profiles')
        .update({ role, is_active, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (data) { sendSuccess(res, data, 'User updated'); return; }
    }

    if (localUpdated) { sendSuccess(res, localUpdated, 'User updated'); return; }
    sendSuccess(res, { id, role, is_active }, 'User updated');
  } catch {
    sendError(res, 'Failed to update user', 500);
  }
};

export const adminDeleteUser = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  userStore.delete(id);
  if (isSupabaseReady()) {
    try { await supabaseAdmin.from('profiles').delete().eq('id', id); } catch {}
  }
  sendSuccess(res, null, 'User removed');
};

// ──────────────── BATCHES ────────────────
export const adminGetBatches = async (req: Request, res: Response) => {
  try {
    const { page, limit } = getPagination(req.query.page as string, req.query.limit as string);
    const storeBatches = batchStore.getAll();

    try {
      const { data } = await supabaseAdmin.from('batches').select('*, categories(name)').order('created_at', { ascending: false });
      if (data && data.length > 0) {
        const dbSlugs = new Set(data.map(d => d.slug || d.id));
        const customStoreItems = storeBatches.filter(i => !dbSlugs.has(i.slug) && !dbSlugs.has(i.id));
        const combined = [...data, ...customStoreItems];
        sendPaginated(res, combined, page, limit, combined.length);
        return;
      }
    } catch {}

    sendPaginated(res, storeBatches, page, limit, storeBatches.length);
  } catch {
    sendPaginated(res, batchStore.getAll(), 1, 10, batchStore.getAll().length);
  }
};

export const adminCreateBatch = async (req: Request, res: Response) => {
  try {
    const body = req.body;

    // Add to real-time batchStore so students immediately see it
    const createdBatch = batchStore.add({
      title: body.title,
      slug: body.slug,
      description: body.description,
      target_exam: body.target_exam,
      level: body.level,
      price: body.price,
      original_price: body.original_price,
      status: body.status,
      is_featured: body.is_featured,
      category_id: body.category_id,
    });

    // Try inserting into DB as well
    try {
      await supabaseAdmin.from('batches').insert({ ...body, slug: createdBatch.slug, enrolled_count: 0 });
    } catch {}

    sendSuccess(res, createdBatch, 'Batch created successfully', 201);
  } catch {
    const fallback = batchStore.add(req.body);
    sendSuccess(res, fallback, 'Batch created', 201);
  }
};

export const adminUpdateBatch = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updated = batchStore.update(id, req.body);

    try {
      await supabaseAdmin.from('batches').update({ ...req.body, updated_at: new Date().toISOString() }).eq('id', id);
    } catch {}

    sendSuccess(res, updated || { id, ...req.body }, 'Batch updated');
  } catch {
    sendError(res, 'Failed to update batch', 500);
  }
};

export const adminDeleteBatch = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    batchStore.delete(id);

    try {
      await supabaseAdmin.from('batches').delete().eq('id', id);
    } catch {}

    sendSuccess(res, null, 'Batch deleted');
  } catch {
    sendError(res, 'Failed to delete batch', 500);
  }
};

// ──────────────── SUBJECTS ────────────────
export const adminGetSubjects = async (req: Request, res: Response) => {
  const { batch_id } = req.query;
  sendSuccess(res, contentStore.getSubjects(batch_id as string | undefined));
};

export const adminCreateSubject = async (req: Request, res: Response) => {
  const { batch_id, batch_name, name, color, order_index } = req.body;
  if (!name) { sendError(res, 'Subject name is required', 400); return; }
  const created = contentStore.addSubject({ batch_id, batch_name, name, color, order_index });
  sendSuccess(res, created, 'Subject created', 201);
};

export const adminDeleteSubject = async (req: Request, res: Response) => {
  contentStore.deleteSubject(String(req.params.id));
  sendSuccess(res, null, 'Subject deleted');
};

// ──────────────── CHAPTERS ────────────────
export const adminCreateChapter = async (req: Request, res: Response) => {
  const { subject_id, title } = req.body;
  if (!subject_id || !title) { sendError(res, 'subject_id and title are required', 400); return; }
  const updated = contentStore.addChapter(subject_id, title);
  if (!updated) { sendError(res, 'Subject not found', 404); return; }
  sendSuccess(res, updated, 'Chapter added', 201);
};

export const adminDeleteChapter = async (req: Request, res: Response) => {
  contentStore.deleteChapter(String(req.params.subjectId), String(req.params.chapterId));
  sendSuccess(res, null, 'Chapter deleted');
};

// ──────────────── LECTURES ────────────────
export const adminGetLectures = async (req: Request, res: Response) => {
  const { batch_id, subject_name } = req.query;
  sendSuccess(res, contentStore.getLectures({
    batch_id: batch_id as string | undefined,
    subject_name: subject_name as string | undefined,
  }));
};

export const adminCreateLecture = async (req: Request, res: Response) => {
  const body = req.body;
  if (!body.title || !body.video_url) {
    sendError(res, 'Title and video_url are required', 400);
    return;
  }
  const driveId = extractDriveFileId(body.video_url) || undefined;
  const created = contentStore.addLecture({
    ...body,
    video_url: toDrivePreviewUrl(body.video_url),
    drive_file_id: driveId,
    is_drive_recording: Boolean(driveId || body.is_drive_recording),
  });
  sendSuccess(res, created, 'Lecture published!', 201);
};

export const adminUpdateLecture = async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const updates = { ...req.body };
  if (updates.video_url) {
    updates.drive_file_id = extractDriveFileId(updates.video_url) || updates.drive_file_id;
    updates.video_url = toDrivePreviewUrl(updates.video_url);
  }
  const updated = contentStore.updateLecture(id, updates);
  if (!updated) { sendError(res, 'Lecture not found', 404); return; }
  sendSuccess(res, updated, 'Lecture updated');
};

export const adminDeleteLecture = async (req: Request, res: Response) => {
  contentStore.deleteLecture(String(req.params.id));
  sendSuccess(res, null, 'Lecture deleted');
};

// ──────────────── LIVE CLASSES ────────────────
export const adminCreateLiveClass = async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('live_classes')
      .insert(req.body)
      .select()
      .single();

    if (error) { sendError(res, error.message); return; }

    sendSuccess(res, data, 'Class scheduled', 201);
  } catch {
    sendError(res, 'Failed to schedule class', 500);
  }
};

export const adminUpdateLiveClass = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabaseAdmin
      .from('live_classes')
      .update({ ...req.body, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) { sendError(res, error.message); return; }

    sendSuccess(res, data, 'Class updated');
  } catch {
    sendError(res, 'Failed to update class', 500);
  }
};

// ──────────────── TESTS & DPPs ────────────────
export const adminGetTests = async (req: Request, res: Response) => {
  const kind = req.query.kind as 'dpp' | 'test' | undefined;
  sendSuccess(res, contentStore.getDpps(kind));
};

export const adminCreateTest = async (req: Request, res: Response) => {
  const body = req.body;
  if (!body.title) { sendError(res, 'Title is required', 400); return; }
  const created = contentStore.addDpp({
    ...body,
    kind: body.kind || 'dpp',
  });
  sendSuccess(res, created, `${created.kind === 'test' ? 'Test' : 'DPP'} created!`, 201);
};

export const adminDeleteTest = async (req: Request, res: Response) => {
  contentStore.deleteDpp(String(req.params.id));
  sendSuccess(res, null, 'Deleted');
};

// ──────────────── ANNOUNCEMENTS ────────────────
export const adminGetAnnouncements = async (_req: Request, res: Response) => {
  sendSuccess(res, contentStore.getAnnouncements());
};

export const adminCreateAnnouncement = async (req: Request, res: Response) => {
  const { title, content, type, batch_id, batch_name, is_pinned } = req.body;
  if (!title || !content) { sendError(res, 'Title and content are required', 400); return; }
  const created = contentStore.addAnnouncement({
    title,
    content,
    type: type || 'general',
    batch_id,
    batch_name,
    is_pinned,
    published_by: req.user?.name || 'Ambition Master Admin',
  });
  sendSuccess(res, created, 'Announcement published!', 201);
};

export const adminDeleteAnnouncement = async (req: Request, res: Response) => {
  contentStore.deleteAnnouncement(String(req.params.id));
  sendSuccess(res, null, 'Announcement deleted');
};

// ──────────────── DOUBTS ────────────────
export const adminGetDoubts = async (req: Request, res: Response) => {
  const { page, limit } = getPagination(req.query.page as string, req.query.limit as string);
  const { status } = req.query;
  const doubts = contentStore.getDoubts({ status: status as string | undefined });
  sendPaginated(res, doubts.slice(0, limit), page, limit, doubts.length);
};

export const adminUpdateDoubtStatus = async (req: Request, res: Response) => {
  const updated = contentStore.updateDoubtStatus(String(req.params.id), req.body.status || 'resolved');
  if (!updated) { sendError(res, 'Doubt not found', 404); return; }
  sendSuccess(res, updated, 'Doubt status updated');
};

export const adminDeleteDoubt = async (req: Request, res: Response) => {
  contentStore.deleteDoubt(String(req.params.id));
  sendSuccess(res, null, 'Doubt deleted');
};

// ──────────────── SETTINGS ────────────────
export const adminGetSettings = async (_req: Request, res: Response) => {
  sendSuccess(res, {
    ...contentStore.getSettings(),
    drive_auth: getDriveAuthStatus(),
  });
};

export const adminUpdateSettings = async (req: Request, res: Response) => {
  const updated = contentStore.updateSettings(req.body || {});
  sendSuccess(res, { ...updated, drive_auth: getDriveAuthStatus() }, 'Platform settings saved!');
};

export const adminGetStudyMaterials = async (req: Request, res: Response) => {
  try {
    const localNotes = notesStore.getAll();
    let dbNotes: any[] = [];
    try {
      const { data } = await supabaseAdmin
        .from('study_materials')
        .select('*, batches(title), subjects(name)')
        .order('created_at', { ascending: false });
      if (data) dbNotes = data;
    } catch {}

    const dbIds = new Set(dbNotes.map((n: any) => n.id));
    const combined = [...localNotes.filter((n: any) => !dbIds.has(n.id)), ...dbNotes];
    sendSuccess(res, combined);
  } catch {
    sendSuccess(res, notesStore.getAll());
  }
};

export const adminCreateStudyMaterial = async (req: Request, res: Response) => {
  try {
    const { title, file_url, type, subject_name, batch_name } = req.body;
    if (!title || !file_url) {
      sendError(res, 'Title and file_url are required', 400);
      return;
    }

    const newNote = notesStore.add({
      title,
      file_url,
      type: type || 'PDF Notes',
      subject_name: subject_name || 'Physics',
      batch_name: batch_name || 'All Batches',
    });

    try {
      await supabaseAdmin.from('study_materials').insert({
        id: newNote.id,
        title: newNote.title,
        file_url: newNote.file_url,
        type: newNote.type,
      });
    } catch {}

    sendSuccess(res, newNote, 'Material added successfully', 201);
  } catch (err: any) {
    sendError(res, err?.message || 'Failed to add material', 500);
  }
};

export const adminDeleteStudyMaterial = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    notesStore.delete(String(id));
    try { await supabaseAdmin.from('study_materials').delete().eq('id', id); } catch {}
    sendSuccess(res, null, 'Study material deleted');
  } catch (err: any) {
    sendError(res, err?.message || 'Failed to delete material', 500);
  }
};

// Static fallback categories (used when Supabase categories table is missing)
const STATIC_CATEGORIES = [
  { id: 'cat_jee', name: 'JEE', slug: 'jee', created_at: new Date().toISOString() },
  { id: 'cat_neet', name: 'NEET', slug: 'neet', created_at: new Date().toISOString() },
  { id: 'cat_foundation', name: 'Foundation', slug: 'foundation', created_at: new Date().toISOString() },
  { id: 'cat_board', name: 'Board Exams', slug: 'board-exams', created_at: new Date().toISOString() },
  { id: 'cat_competitive', name: 'Competitive Exams', slug: 'competitive-exams', created_at: new Date().toISOString() },
];

export const adminGetCategories = async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('categories')
      .select('*')
      .order('name');

    if (!error && data && data.length > 0) {
      sendSuccess(res, data);
      return;
    }

    // Table missing or empty — return static categories
    sendSuccess(res, STATIC_CATEGORIES);
  } catch {
    sendSuccess(res, STATIC_CATEGORIES);
  }
};
