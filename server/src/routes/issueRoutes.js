const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const upload = require('../middleware/upload');
const { verifyJWT, requireAdmin } = require('../middleware/auth');
const controller = require('../controllers/issueController');
const duplicateController = require('../controllers/duplicateController');

// Rate limit issue creation: max 5 reports per user per hour
const createIssueLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,          // 1 hour
  max: 5,
  keyGenerator: (req) => req.user?.id?.toString() || req.ip,
  message: { error: 'Too many reports submitted. Please wait before reporting again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.post('/', verifyJWT, createIssueLimiter, upload.single('image'), controller.createIssue);
router.get('/my', verifyJWT, controller.getMyIssues);
router.get('/stats', verifyJWT, requireAdmin, controller.getStats);
router.get('/', verifyJWT, requireAdmin, controller.getIssues);
router.get('/:id', verifyJWT, controller.getIssueById);
router.patch('/:id/status', verifyJWT, requireAdmin, controller.updateStatus);
router.post('/:id/upvote', verifyJWT, controller.toggleUpvote);
router.post('/:id/check-duplicates', verifyJWT, requireAdmin, duplicateController.checkDuplicates);
router.get('/stats/public', controller.getPublicStats);
router.get('/:id/history', verifyJWT, controller.getIssueHistory);
router.get('/export/csv', verifyJWT, requireAdmin, controller.exportIssuesCSV);


module.exports = router;