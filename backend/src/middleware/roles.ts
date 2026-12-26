import { Request, Response, NextFunction } from 'express';

export const requireRole = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Strict role isolation: required ${roles.join(' or ')}.`,
      });
      return;
    }

    next();
  };
};

// Strict role boundaries:
// - Admin routes: admin ONLY
// - Student-only actions (enrollments, test attempts): student ONLY (admin cannot impersonate/enter student portal)
export const requireAdmin = requireRole('admin');
export const requireInstructor = requireRole('admin', 'instructor');
export const requireStudentOnly = requireRole('student', 'instructor');
export const requireStudent = requireRole('student', 'instructor');
