import { Router, Request, Response } from 'express';
import { notesStore } from '../store/notesStore';
import { contentStore } from '../store/contentStore';
import { sendSuccess, sendError } from '../utils/response';

const router = Router();

// Public/Student readable study materials (fixes 403 bug where students called /api/admin/study-materials)
router.get('/study-materials', (_req: Request, res: Response) => {
  sendSuccess(res, notesStore.getAll());
});

// Public/Student readable recorded lectures (including Google Drive recordings)
router.get('/lectures', (req: Request, res: Response) => {
  const { batch_id, subject_name } = req.query;
  sendSuccess(
    res,
    contentStore.getLectures({
      batch_id: batch_id as string | undefined,
      subject_name: subject_name as string | undefined,
    })
  );
});

router.get('/lectures/:id', (req: Request, res: Response) => {
  const lec = contentStore.getLectureById(String(req.params.id));
  if (!lec) { sendError(res, 'Lecture not found', 404); return; }
  sendSuccess(res, lec);
});

// Public/Student readable subjects & chapters
router.get('/subjects', (req: Request, res: Response) => {
  sendSuccess(res, contentStore.getSubjects(req.query.batch_id as string | undefined));
});

// Public/Student readable DPPs & Tests
router.get('/dpps', (req: Request, res: Response) => {
  const kind = req.query.kind as 'dpp' | 'test' | undefined;
  sendSuccess(res, contentStore.getDpps(kind));
});

// Public/Student readable announcements
router.get('/announcements', (req: Request, res: Response) => {
  sendSuccess(res, contentStore.getAnnouncements(req.query.batch_id as string | undefined));
});

// Non-sensitive platform config for UI branding
router.get('/settings/public', (_req: Request, res: Response) => {
  const s = contentStore.getSettings();
  sendSuccess(res, {
    academy_name: s.academy_name,
    tagline: s.tagline,
    default_live_platform: s.default_live_platform,
    default_stream_quality: s.default_stream_quality,
    jitsi_domain: s.jitsi_domain,
    strict_role_isolation: true,
  });
});

export default router;
