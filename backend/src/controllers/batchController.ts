import { Request, Response } from 'express';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { sendSuccess, sendError, sendPaginated, getPagination } from '../utils/response';
import { batchStore } from '../store/batchStore';
import { enrollmentStore } from '../store/enrollmentStore';

// GET /api/batches — public & student listing
export const getBatches = async (req: Request, res: Response) => {
  try {
    const { page, limit } = getPagination(req.query.page as string, req.query.limit as string);
    const { category, search, level } = req.query;

    let items = [...batchStore.getAll()];

    if (isSupabaseConfigured()) {
      try {
        const { data } = await supabaseAdmin.from('batches').select('*, categories(name)').order('created_at', { ascending: false });
        if (data && data.length > 0) {
          const dbSlugs = new Set(data.map(d => d.slug || d.id));
          const customStoreItems = items.filter(i => !dbSlugs.has(i.slug) && !dbSlugs.has(i.id));
          items = [...data, ...customStoreItems];
        }
      } catch {}
    }

    if (category) {
      items = items.filter(b => b.categories?.name?.toLowerCase().includes((category as string).toLowerCase()));
    }
    if (level) {
      items = items.filter(b => b.level === level);
    }
    if (search) {
      const q = (search as string).toLowerCase();
      items = items.filter(b => b.title.toLowerCase().includes(q) || b.target_exam?.toLowerCase().includes(q));
    }

    sendPaginated(res, items, page, limit, items.length);
  } catch {
    sendPaginated(res, batchStore.getAll(), 1, 12, batchStore.getAll().length);
  }
};

// GET /api/batches/:slug — single batch detail
export const getBatchBySlug = async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const found = batchStore.getBySlug(slug);
    if (found) {
      sendSuccess(res, found);
      return;
    }

    if (isSupabaseConfigured()) {
      const { data } = await supabaseAdmin
        .from('batches')
        .select('*, categories(name, slug), subjects(*)')
        .eq('slug', slug)
        .single();
      if (data) { sendSuccess(res, data); return; }
    }

    sendError(res, 'Batch not found', 404);
  } catch {
    sendError(res, 'Batch not found', 404);
  }
};

// GET /api/batches/:id/enroll-check — real enrollment check (no fake auto-enroll)
export const checkEnrollment = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const userId = req.user!.id;

    const local = enrollmentStore.getByStudentAndBatch(userId, id);
    if (local && local.status === 'active') {
      sendSuccess(res, { enrolled: true, enrollment: local });
      return;
    }

    if (isSupabaseConfigured()) {
      const { data } = await supabaseAdmin
        .from('enrollments')
        .select('id, status, enrolled_at')
        .eq('batch_id', id)
        .eq('student_id', userId)
        .single();
      if (data) {
        sendSuccess(res, { enrolled: true, enrollment: data });
        return;
      }
    }

    sendSuccess(res, { enrolled: false, enrollment: null });
  } catch {
    sendSuccess(res, { enrolled: false, enrollment: null });
  }
};
