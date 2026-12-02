const prisma = require('../config/db');
const { computeUrgency } = require('../services/urgencyService');
const axios = require('axios');

// Call the AI microservice for text classification
async function classifyWithAI(text) {
  try {
    const res = await axios.post('http://localhost:8000/predict/text', { text }, {
      timeout: 3000,
    });
    return res.data;
  } catch (err) {
    console.warn('AI service unavailable:', err.message);
    return null; // fail gracefully — issue still created, just without AI
  }
}


// Call the AI microservice to classify an uploaded image
async function classifyImageWithAI(filePath) {
  if (!filePath) return null;
  try {
    const fs = require('fs');
    const FormData = require('form-data');
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath));
    const res = await axios.post('http://localhost:8000/predict/image', form, {
      headers: form.getHeaders(),
      timeout: 15000,
    });
    return res.data;
  } catch (err) {
    console.warn('Image AI unavailable:', err.message);
    return null;
  }
}

exports.createIssue = async (req, res, next) => {
  try {
    const { title, description, categoryId, lat, lng, addressText, mlCategoryHint, mlUrgencyHint } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required' });
    }
    if (lat === undefined || lng === undefined) {
      return res.status(400).json({ error: 'Location (lat, lng) is required' });
    }

    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    if (Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }

    let baseWeight = 1;
    let catId = null;
    if (categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: parseInt(categoryId) } });
      if (!cat) return res.status(400).json({ error: 'Invalid category' });
      baseWeight = cat.baseWeight;
      catId = cat.id;
    }

    // ─── Call AI microservice (once) ───
    const aiResult = await classifyWithAI(`${title}. ${description}`);
    const aiCategory = aiResult?.category || null;
    const aiUrgency = aiResult?.urgency || null;
        // ─── Call image AI if an image was uploaded ───
    let aiImage = null;
    let aiImageEmbedding = null;
    if (req.file) {
      const filePath = req.file.path;
      aiImage = await classifyImageWithAI(filePath);
      if (aiImage && aiImage.embedding) {
        aiImageEmbedding = aiImage.embedding;
      }
    }
    const aiConfidence = aiResult?.category_confidence || null;

    // Compute urgency score — AI prediction (post-override) feeds the formula
    const urgencyScore = computeUrgency({ baseWeight, mlUrgencyHint: aiUrgency || mlUrgencyHint });

    // ─── Image comes from multer (req.file), stored as a relative URL ───
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

    const issue = await prisma.issue.create({
           data: {
        userId: req.user.id,
        categoryId: catId,
        title,
        description,
        imageUrl,
        lat: latNum,
        lng: lngNum,
        addressText: addressText || null,
        status: 'pending',
        urgencyScore,
        mlCategoryHint: aiCategory || mlCategoryHint || null,
        mlUrgencyHint: aiUrgency || mlUrgencyHint || null,
        imageEmbedding: aiImageEmbedding ? aiImageEmbedding : null,
      },
      include: { category: true, user: { select: { id: true, fullName: true } } },
    });

    res.status(201).json(issue);
  } catch (err) { next(err); }
};
exports.getIssues = async (req, res, next) => {
  try {
    const { status, categoryId, sort, search, page = 1, limit = 20 } = req.query;
    const where = {};
    if (status && status !== 'all') where.status = status;
    if (categoryId) where.categoryId = parseInt(categoryId);
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    let orderBy = { createdAt: 'desc' };
    if (sort === 'urgency') orderBy = [{ urgencyScore: 'desc' }, { createdAt: 'asc' }];
    if (sort === 'oldest') orderBy = { createdAt: 'asc' };

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [issues, total] = await Promise.all([
      prisma.issue.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
        select: {
          id: true, title: true, description: true, imageUrl: true,
          lat: true, lng: true, addressText: true, status: true,
          urgencyScore: true, upvotes: true,
          mlCategoryHint: true, mlUrgencyHint: true, adminNote: true,
          createdAt: true, updatedAt: true, userId: true, categoryId: true,
          category: true,
          user: { select: { id: true, fullName: true, reputation: true } },
        },
      }),
      prisma.issue.count({ where }),
    ]);

    res.json({
      issues,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) { next(err); }
};

exports.getMyIssues = async (req, res, next) => {
  try {
    const issues = await prisma.issue.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
            include: {
        category: true,
        user: { select: { id: true, fullName: true, reputation: true } },
        upvoteRecords: { where: { userId: req.user.id }, select: { userId: true } },
      },
    });
    const result = issues.map(({ upvoteRecords, ...rest }) => ({
      ...rest,
      hasUpvoted: upvoteRecords.length > 0,
    }));
    res.json(result);
  } catch (err) { next(err); }
};

/**
 * GET /api/issues/:id/history
 * Returns the status change history for an issue.
 * Accessible to the reporter and to admins.
 */
exports.getIssueHistory = async (req, res, next) => {
  try {
    const issueId = parseInt(req.params.id);
    const issue = await prisma.issue.findUnique({
      where: { id: issueId },
      select: { userId: true },
    });
    if (!issue) return res.status(404).json({ error: 'Issue not found' });

    // Only owner or admin can view history
    if (issue.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }

    const history = await prisma.statusHistory.findMany({
      where: { issueId },
      orderBy: { changedAt: 'asc' },
      include: {
        admin: { select: { fullName: true } },
      },
    });

    res.json(history);
  } catch (err) { next(err); }
};

exports.getIssueById = async (req, res, next) => {
  try {
    const issue = await prisma.issue.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        category: true,
        user: { select: { id: true, fullName: true } },
        history: { include: { admin: { select: { fullName: true } } }, orderBy: { changedAt: 'desc' } },
      },
    });
    if (!issue) return res.status(404).json({ error: 'Issue not found' });
    res.json(issue);
  } catch (err) { next(err); }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body;
    const allowed = ['pending', 'in_progress', 'acted_on', 'not_done'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Use: ' + allowed.join(', ') });
    }

    const issueId = parseInt(req.params.id);
    const existing = await prisma.issue.findUnique({ where: { id: issueId } });
    if (!existing) return res.status(404).json({ error: 'Issue not found' });

    const updated = await prisma.issue.update({
      where: { id: issueId },
      data: { status, adminNote: note || null },
    });

    await prisma.statusHistory.create({
      data: {
        issueId,
        oldStatus: existing.status,
        newStatus: status,
        changedBy: req.user.id,
        note: note || null,
      },
    });
        // ─── Adjust reporter reputation based on status ───
    if (existing.userId) {
      let delta = 0;
      if (status === 'acted_on') delta = 5;
      else if (status === 'in_progress') delta = 1;
      else if (status === 'not_done') delta = -3;

      if (delta !== 0) {
        await prisma.user.update({
          where: { id: existing.userId },
          data: { reputation: { increment: delta } },
        });
      }
    }
    res.json(updated);
  } catch (err) { next(err); }
};


/**
 * GET /api/issues/stats/public
 * Public stats for landing page — no auth required.
 * Returns only aggregated counts (no sensitive data).
 */
exports.getPublicStats = async (req, res, next) => {
  try {
    const [total, resolved, last30Days] = await Promise.all([
      prisma.issue.count(),
      prisma.issue.count({ where: { status: 'acted_on' } }),
      prisma.issue.count({
        where: { createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } },
      }),
    ]);

    const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

    res.json({
      total,
      resolved,
      resolutionRate,
      last30Days,
    });
  } catch (err) { next(err); }
};

exports.getStats = async (req, res, next) => {
  try {
    const [total, pending, inProgress, actedOn, notDone, byCategory] = await Promise.all([
      prisma.issue.count(),
      prisma.issue.count({ where: { status: 'pending' } }),
      prisma.issue.count({ where: { status: 'in_progress' } }),
      prisma.issue.count({ where: { status: 'acted_on' } }),
      prisma.issue.count({ where: { status: 'not_done' } }),
      prisma.category.findMany({
        include: { _count: { select: { issues: true } } },
      }),
    ]);

    res.json({
      total,
      byStatus: { pending, in_progress: inProgress, acted_on: actedOn, not_done: notDone },
      byCategory: byCategory.map(c => ({ id: c.id, name: c.name, count: c._count.issues })),
    });
  } catch (err) { next(err); }
};

/**
 * GET /api/issues/export/csv
 * Exports all issues as a CSV file (admin only).
 */
exports.exportIssuesCSV = async (req, res, next) => {
  try {
    const issues = await prisma.issue.findMany({
      include: {
        category: true,
        user: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const escape = (v) => {
      if (v == null) return '';
      const s = String(v).replace(/"/g, '""');
      return /[",\n]/.test(s) ? `"${s}"` : s;
    };

    const header = [
      'ID', 'Title', 'Description', 'Category', 'Status',
      'Urgency Score', 'Upvotes', 'Reporter Name', 'Reporter Email',
      'Address', 'Latitude', 'Longitude', 'Admin Note', 'Created At',
    ].join(',');

    const rows = issues.map((i) => [
      i.id,
      escape(i.title),
      escape(i.description),
      escape(i.category?.name || ''),
      i.status,
      i.urgencyScore,
      i.upvotes,
      escape(i.user?.fullName || 'Anonymous'),
      escape(i.user?.email || ''),
      escape(i.addressText || ''),
      i.lat,
      i.lng,
      escape(i.adminNote || ''),
      i.createdAt.toISOString(),
    ].join(','));

    const csv = [header, ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="nyeri-issues-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(csv);
  } catch (err) { next(err); }
};

/**
 * POST /api/issues/:id/upvote
 * Toggle upvote on an issue. If user has already voted, remove the vote.
 * Recomputes urgency score after each change.
 */
exports.toggleUpvote = async (req, res, next) => {
  try {
    const issueId = parseInt(req.params.id);
    const userId = req.user.id;

    const issue = await prisma.issue.findUnique({ where: { id: issueId } });
    if (!issue) return res.status(404).json({ error: 'Issue not found' });

    const existingVote = await prisma.issueUpvote.findUnique({
      where: { issueId_userId: { issueId, userId } },
    });

    let action;             
    if (existingVote) {
      // Remove vote
      await prisma.issueUpvote.delete({ where: { issueId_userId: { issueId, userId } } });
      await prisma.issue.update({
        where: { id: issueId },
        data: { upvotes: { decrement: 1 } },
      });
      action = 'removed';
    } else {
      // Add vote
      await prisma.issueUpvote.create({ data: { issueId, userId } });
      await prisma.issue.update({
        where: { id: issueId },
        data: { upvotes: { increment: 1 } },
      });
      action = 'added';
    }

    // Recompute urgency score (upvotes * 2 in formula)
    const updated = await prisma.issue.findUnique({ where: { id: issueId } });
    const newScore = computeUrgency({
      baseWeight: updated.urgencyScore > 0 ? 0 : 0, // placeholder — we recompute from category
      upvotes: updated.upvotes,
      mlUrgencyHint: updated.mlUrgencyHint,
      createdAt: updated.createdAt,
    });

    // Simpler: fetch the category's base weight to recompute correctly
    const category = updated.categoryId
      ? await prisma.category.findUnique({ where: { id: updated.categoryId } })
      : null;
    const finalScore = computeUrgency({
      baseWeight: category?.baseWeight || 1,
      upvotes: updated.upvotes,
      mlUrgencyHint: updated.mlUrgencyHint,
      createdAt: updated.createdAt,
    });

    await prisma.issue.update({ where: { id: issueId }, data: { urgencyScore: finalScore } });

    res.json({
      action,
      upvotes: updated.upvotes,
      urgencyScore: finalScore,
      hasUpvoted: action === 'added',
    });
  } catch (err) { next(err); }
};