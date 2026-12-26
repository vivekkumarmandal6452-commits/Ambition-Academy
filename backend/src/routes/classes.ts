import { Router } from 'express';
import {
  getLiveClasses,
  getLiveClassById,
  getClassChat,
  postClassChat,
  getClassPolls,
  createClassPoll,
  voteClassPoll,
  closeClassPoll,
  getRaisedHands,
  toggleRaiseHand,
  dismissRaisedHand,
} from '../controllers/classController';
import { authenticate, optionalAuth } from '../middleware/auth';
import { requireAdmin } from '../middleware/roles';

const router = Router();

router.get('/', optionalAuth, getLiveClasses);
router.get('/:id', optionalAuth, getLiveClassById);

// Real-time Classroom Chat & Live Polls
router.get('/:id/chat', optionalAuth, getClassChat);
router.post('/:id/chat', authenticate, postClassChat);
router.get('/:id/polls', optionalAuth, getClassPolls);
router.post('/:id/polls', authenticate, requireAdmin, createClassPoll);
router.post('/:id/polls/:pollId/vote', authenticate, voteClassPoll);
router.post('/:id/polls/:pollId/close', authenticate, requireAdmin, closeClassPoll);

// Raise Hand Queue
router.get('/:id/hands', optionalAuth, getRaisedHands);
router.post('/:id/hands/toggle', authenticate, toggleRaiseHand);
router.post('/:id/hands/:studentId/dismiss', authenticate, requireAdmin, dismissRaisedHand);

export default router;
