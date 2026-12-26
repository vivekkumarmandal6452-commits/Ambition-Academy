import { Request, Response } from 'express';
import { supabaseAdmin } from '../config/supabase';
import { sendSuccess, sendError, sendPaginated, getPagination } from '../utils/response';
import { contentStore } from '../store/contentStore';

// GET /api/doubts — students see their own doubts; admin sees all
export const getDoubts = async (req: Request, res: Response) => {
  try {
    const { page, limit } = getPagination(req.query.page as string, req.query.limit as string);
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'admin';
    const { status } = req.query;

    const localDoubts = contentStore.getDoubts({
      status: status as string | undefined,
      student_id: isAdmin ? undefined : userId,
    }).map(d => ({
      ...d,
      profiles: { name: d.student_name },
      subjects: { name: d.subject_name || 'General' },
      doubt_answers: d.answers.map(a => ({
        id: a.id,
        answer_text: a.answer_text,
        created_at: a.created_at,
        profiles: { name: a.answered_by },
      })),
    }));

    sendPaginated(res, localDoubts.slice(0, limit), page, limit, localDoubts.length);
  } catch {
    sendPaginated(res, [], 1, 10, 0);
  }
};

// POST /api/doubts — student creates doubt
export const createDoubt = async (req: Request, res: Response) => {
  try {
    const { batch_name, subject_name, title, description, image_url } = req.body;
    if (!title || !description) {
      sendError(res, 'Title and description are required', 400);
      return;
    }

    const created = contentStore.addDoubt({
      student_id: req.user!.id,
      student_name: req.user!.name || req.user!.email.split('@')[0],
      student_email: req.user!.email,
      batch_name: batch_name || 'General',
      subject_name: subject_name || 'Physics',
      title,
      description,
      image_url,
    });

    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase')) {
        await supabaseAdmin.from('doubts').insert({
          student_id: req.user!.id,
          title,
          description,
          image_url,
          status: 'pending',
        });
      }
    } catch {}

    sendSuccess(res, {
      ...created,
      subjects: { name: created.subject_name },
      doubt_answers: [],
    }, 'Doubt submitted successfully!', 201);
  } catch {
    sendError(res, 'Failed to create doubt', 500);
  }
};

// POST /api/doubts/:id/answer — admin/instructor only
export const answerDoubt = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const { answer_text } = req.body;
    if (!answer_text?.trim()) {
      sendError(res, 'Answer text is required', 400);
      return;
    }

    const updated = contentStore.answerDoubt(
      id,
      String(answer_text).trim(),
      req.user?.name || 'Ambition Faculty'
    );

    if (!updated) {
      sendError(res, 'Doubt not found', 404);
      return;
    }

    sendSuccess(res, updated, 'Answer posted!', 201);
  } catch {
    sendError(res, 'Failed to answer doubt', 500);
  }
};
