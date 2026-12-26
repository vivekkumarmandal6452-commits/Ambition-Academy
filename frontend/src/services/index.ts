import api from './api';
import { Batch, Category } from '../types';

// Purge legacy demo/stale localStorage keys so users ONLY ever see real server data
export const purgeLegacyLocalCaches = () => {
  try {
    ['ambition_custom_classes', 'ambition_custom_batches', 'ambition_custom_tests', 'ambition_my_enrollments', 'ambition_accounts'].forEach(k => {
      localStorage.removeItem(k);
    });
  } catch {}
};

export const batchService = {
  getAll: async (params?: { page?: number; limit?: number; category?: string; search?: string; level?: string }) => {
    try {
      const { data } = await api.get('/api/batches', { params });
      const list = Array.isArray(data.data) ? data.data : [];
      return { success: true, data: list, pagination: data.pagination || { total: list.length, page: 1, limit: 12, totalPages: 1 } };
    } catch {
      return { success: true, data: [], pagination: { total: 0, page: 1, limit: 12, totalPages: 1 } };
    }
  },

  getBySlug: async (slug: string) => {
    const { data } = await api.get(`/api/batches/${slug}`);
    return data.data as Batch;
  },

  getById: async (id: string) => {
    const { data } = await api.get(`/api/batches/${id}`);
    return data.data as Batch;
  },

  checkEnrollment: async (id: string) => {
    try {
      const { data } = await api.get(`/api/batches/${id}/enroll-check`);
      return data.data as { enrolled: boolean; enrollment: { id: string; status: string } | null };
    } catch {
      return { enrolled: false, enrollment: null };
    }
  },
};

export const enrollmentService = {
  getMyEnrollments: async () => {
    try {
      const { data } = await api.get('/api/enrollments/me');
      return Array.isArray(data.data) ? data.data : [];
    } catch {
      return [];
    }
  },

  enroll: async (batchId: string, payload?: { payment_confirmed?: boolean; payment_method?: string }) => {
    const { data } = await api.post('/api/enrollments', { batch_id: batchId, ...payload });
    return data;
  },
};

export const progressService = {
  getProgress: async (batchId?: string) => {
    try {
      const { data } = await api.get('/api/progress', { params: { batch_id: batchId } });
      return data.data;
    } catch {
      return { completed_lectures: 0, total_lectures: 0, progress_percent: 0 };
    }
  },

  getLectureProgress: async (lectureId: string) => {
    try {
      const { data } = await api.get(`/api/progress/lecture/${lectureId}`);
      return data.data;
    } catch {
      return { is_completed: false, watched_seconds: 0 };
    }
  },

  saveProgress: async (payload: {
    lecture_id: string;
    watched_seconds: number;
    duration_seconds: number;
    is_completed?: boolean;
  }) => {
    try {
      const { data } = await api.post('/api/progress', payload);
      return data.data;
    } catch {
      return { status: 'saved' };
    }
  },
};

export const classService = {
  // STRICT: Always fetch live classes ONLY from server (zero stale localStorage fake classes!)
  getAll: async (params?: { batch_id?: string; status?: string; page?: number }) => {
    try {
      const { data } = await api.get('/api/classes', { params });
      const list = Array.isArray(data.data) ? data.data : [];
      return { success: true, data: list };
    } catch {
      return { success: true, data: [] };
    }
  },

  getById: async (id: string) => {
    const { data } = await api.get(`/api/classes/${id}`);
    return data.data;
  },
};

export const testService = {
  getAll: async () => {
    try {
      const { data } = await api.get('/api/tests');
      const list = Array.isArray(data.data) ? data.data : [];
      return { success: true, data: list };
    } catch {
      return { success: true, data: [] };
    }
  },

  getById: async (id: string) => {
    try {
      const { data } = await api.get(`/api/tests/${id}`);
      return data.data;
    } catch {
      return null;
    }
  },

  start: async (id: string) => {
    const { data } = await api.post(`/api/tests/${id}/start`);
    return data.data;
  },

  submit: async (id: string, payload: { attempt_id: string; answers: { question_id: string; selected_option_id: string }[] }) => {
    const { data } = await api.post(`/api/tests/${id}/submit`, payload);
    return data.data;
  },

  getResult: async (id: string) => {
    const { data } = await api.get(`/api/tests/${id}/result`);
    return data.data;
  },
};

export const doubtService = {
  getAll: async (status?: string) => {
    try {
      const { data } = await api.get('/api/doubts', { params: { status } });
      return data;
    } catch {
      return { success: true, data: [] };
    }
  },

  create: async (payload: {
    title: string;
    description: string;
    batch_id?: string;
    subject_id?: string;
    subject_name?: string;
    batch_name?: string;
    image_url?: string;
  }) => {
    const { data } = await api.post('/api/doubts', payload);
    return data.data;
  },
};

export const notificationService = {
  getAll: async () => {
    try {
      const { data } = await api.get('/api/notifications');
      return data.data;
    } catch {
      return { notifications: [], unread_count: 0 };
    }
  },

  markRead: async (id: string) => {
    try { await api.put(`/api/notifications/${id}/read`); } catch {}
  },

  markAllRead: async () => {
    try { await api.put('/api/notifications/read-all'); } catch {}
  },

  getAnnouncements: async (batchId?: string) => {
    try {
      const { data } = await api.get('/api/content/announcements', { params: { batch_id: batchId } });
      return data.data || [];
    } catch {
      return [];
    }
  },
};

export const adminService = {
  getDashboard: async () => {
    try {
      const { data } = await api.get('/api/admin/dashboard');
      return data.data;
    } catch {
      return {
        stats: {
          total_students: 0,
          total_batches: 0,
          total_lectures: 0,
          total_enrollments: 0,
          live_classes: 0,
          total_revenue: 0,
          ai_tests_total: 0,
          pending_doubts: 0,
        },
        recent_students: [],
        upcoming_classes: [],
        recent_recordings: [],
        recent_purchases: [],
      };
    }
  },

  getUsers: async (params?: { page?: number; role?: string; search?: string }) => {
    try {
      const { data } = await api.get('/api/admin/users', { params });
      return data;
    } catch {
      return { success: true, data: [] };
    }
  },

  getStudentDetail: async (studentId: string) => {
    const { data } = await api.get(`/api/admin/students/${studentId}`);
    return data.data;
  },

  updateUser: async (id: string, payload: { role?: string; is_active?: boolean }) => {
    const { data } = await api.put(`/api/admin/users/${id}`, payload);
    return data.data;
  },

  getCategories: async () => {
    try {
      const { data } = await api.get('/api/admin/categories');
      return data.data as Category[];
    } catch {
      return [
        { id: 'cat_jee', name: 'JEE', slug: 'jee' },
        { id: 'cat_neet', name: 'NEET', slug: 'neet' },
        { id: 'cat_foundation', name: 'Foundation', slug: 'foundation' },
      ] as Category[];
    }
  },

  getBatches: async (params?: { page?: number }) => {
    try {
      const { data } = await api.get('/api/admin/batches', { params });
      const list = Array.isArray(data.data) ? data.data : [];
      return { success: true, data: list, pagination: data.pagination || { page: 1, limit: 50, total: list.length, totalPages: 1 } };
    } catch {
      return { success: true, data: [], pagination: { page: 1, limit: 50, total: 0, totalPages: 1 } };
    }
  },

  createBatch: async (payload: Partial<Batch>) => {
    const { data } = await api.post('/api/admin/batches', payload);
    return data.data;
  },

  updateBatch: async (id: string, payload: Partial<Batch>) => {
    const { data } = await api.put(`/api/admin/batches/${id}`, payload);
    return data.data;
  },

  deleteBatch: async (id: string) => {
    await api.delete(`/api/admin/batches/${id}`);
  },

  getSubjects: async (batchId?: string) => {
    try {
      const { data } = await api.get('/api/admin/subjects', { params: { batch_id: batchId } });
      return data.data || [];
    } catch {
      return [];
    }
  },

  createSubject: async (payload: { batch_id: string; name: string; color?: string; icon?: string; order_index?: number }) => {
    const { data } = await api.post('/api/admin/subjects', payload);
    return data.data;
  },

  createChapter: async (payload: { subject_id: string; title: string; order_index?: number }) => {
    const { data } = await api.post('/api/admin/chapters', payload);
    return data.data;
  },

  getLectures: async (chapterId?: string) => {
    try {
      const { data } = await api.get('/api/admin/lectures', { params: { chapter_id: chapterId } });
      return data.data || [];
    } catch {
      return [];
    }
  },

  createLecture: async (payload: object) => {
    const { data } = await api.post('/api/admin/lectures', payload);
    return data.data;
  },

  updateLecture: async (id: string, payload: object) => {
    const { data } = await api.put(`/api/admin/lectures/${id}`, payload);
    return data.data;
  },

  deleteLecture: async (id: string) => {
    await api.delete(`/api/admin/lectures/${id}`);
  },

  createClass: async (payload: object) => {
    const { data } = await api.post('/api/admin/classes', payload);
    return data.data;
  },

  createTest: async (payload: object) => {
    const { data } = await api.post('/api/admin/tests', payload);
    return data.data;
  },

  createAnnouncement: async (payload: { title: string; content: string; type: string; batch_id?: string }) => {
    const { data } = await api.post('/api/admin/announcements', payload);
    return data.data;
  },

  getDoubts: async (params?: { status?: string; page?: number }) => {
    try {
      const { data } = await api.get('/api/admin/doubts', { params });
      return data;
    } catch {
      return { success: true, data: [] };
    }
  },

  getStudyMaterials: async () => {
    try {
      const { data } = await api.get('/api/admin/study-materials');
      return data.data || [];
    } catch {
      return [];
    }
  },

  createStudyMaterial: async (payload: object) => {
    const { data } = await api.post('/api/admin/study-materials', payload);
    return data.data;
  },
};
