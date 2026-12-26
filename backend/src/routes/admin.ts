import { Router } from 'express';
import {
  getAdminDashboard, getUsers, updateUserRole, adminDeleteUser,
  adminGetBatches, adminCreateBatch, adminUpdateBatch, adminDeleteBatch,
  adminGetSubjects, adminCreateSubject, adminDeleteSubject,
  adminCreateChapter, adminDeleteChapter,
  adminGetLectures, adminCreateLecture, adminUpdateLecture, adminDeleteLecture,
  adminGetTests, adminCreateTest, adminDeleteTest,
  adminGetAnnouncements, adminCreateAnnouncement, adminDeleteAnnouncement,
  adminGetDoubts, adminUpdateDoubtStatus, adminDeleteDoubt,
  adminGetStudyMaterials, adminCreateStudyMaterial, adminDeleteStudyMaterial, adminGetCategories,
  getAdminRevenue, getAdminPurchases, getStudentDetail, getAdminAITestAnalytics,
  adminGetSettings, adminUpdateSettings,
} from '../controllers/adminController';
import { createLiveClass, updateLiveClass, deleteLiveClass, getLiveClasses } from '../controllers/classController';
import { answerDoubt } from '../controllers/doubtController';
import { authenticate } from '../middleware/auth';
import { requireAdmin } from '../middleware/roles';

const router = Router();

router.use(authenticate, requireAdmin);

// Dashboard
router.get('/dashboard', getAdminDashboard);

// Categories
router.get('/categories', adminGetCategories);

// Users
router.get('/users', getUsers);
router.put('/users/:id', updateUserRole);
router.delete('/users/:id', adminDeleteUser);

// Student Detail
router.get('/students/:studentId', getStudentDetail);

// Batches
router.get('/batches', adminGetBatches);
router.post('/batches', adminCreateBatch);
router.put('/batches/:id', adminUpdateBatch);
router.delete('/batches/:id', adminDeleteBatch);

// Subjects & Chapters
router.get('/subjects', adminGetSubjects);
router.post('/subjects', adminCreateSubject);
router.delete('/subjects/:id', adminDeleteSubject);
router.post('/chapters', adminCreateChapter);
router.delete('/subjects/:subjectId/chapters/:chapterId', adminDeleteChapter);

// Lectures
router.get('/lectures', adminGetLectures);
router.post('/lectures', adminCreateLecture);
router.put('/lectures/:id', adminUpdateLecture);
router.delete('/lectures/:id', adminDeleteLecture);

// Live Classes
router.get('/classes', getLiveClasses);
router.post('/classes', createLiveClass);
router.put('/classes/:id', updateLiveClass);
router.delete('/classes/:id', deleteLiveClass);

// Tests & DPPs
router.get('/tests', adminGetTests);
router.post('/tests', adminCreateTest);
router.delete('/tests/:id', adminDeleteTest);

// Announcements
router.get('/announcements', adminGetAnnouncements);
router.post('/announcements', adminCreateAnnouncement);
router.delete('/announcements/:id', adminDeleteAnnouncement);

// Doubts
router.get('/doubts', adminGetDoubts);
router.post('/doubts/:id/answer', answerDoubt);
router.put('/doubts/:id/status', adminUpdateDoubtStatus);
router.delete('/doubts/:id', adminDeleteDoubt);

// Study Materials
router.get('/study-materials', adminGetStudyMaterials);
router.post('/study-materials', adminCreateStudyMaterial);
router.delete('/study-materials/:id', adminDeleteStudyMaterial);

// Revenue & Purchases
router.get('/revenue', getAdminRevenue);
router.get('/purchases', getAdminPurchases);

// AI Analytics
router.get('/ai-analytics', getAdminAITestAnalytics);

// Platform Settings
router.get('/settings', adminGetSettings);
router.put('/settings', adminUpdateSettings);

export default router;
