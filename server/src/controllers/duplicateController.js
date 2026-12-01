const prisma = require('../config/db');
const axios = require('axios');

// Haversine distance in meters
function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth radius in meters
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

/**
 * POST /api/issues/:id/check-duplicates
 * Admin-only. Finds issues within 200m whose images are >0.85 similar.
 */
exports.checkDuplicates = async (req, res, next) => {
  try {
    const issueId = parseInt(req.params.id);
    const target = await prisma.issue.findUnique({ where: { id: issueId } });
    if (!target) return res.status(404).json({ error: 'Issue not found' });

    if (!target.imageEmbedding) {
      return res.json({ duplicates: [], count: 0, reason: 'No image on this issue' });
    }

    // Fetch nearby issues (cheap DB query) — 200m radius
    const candidates = await prisma.issue.findMany({
      where: { id: { not: issueId } },
      select: {
        id: true, title: true, lat: true, lng: true, imageEmbedding: true, status: true,
      },
    });

    const nearby = candidates.filter(
      (c) =>
        c.imageEmbedding &&
        haversineMeters(target.lat, target.lng, c.lat, c.lng) <= 200
    );

    if (nearby.length === 0) {
      return res.json({ duplicates: [], count: 0, reason: 'No nearby issues with images' });
    }

    // Call AI service for embedding comparison
    try {
      const aiRes = await axios.post(
        'http://localhost:8000/find-duplicates',
        {
          target_embedding: target.imageEmbedding,
          candidates: nearby.map((c) => ({
            issue_id: c.id,
            embedding: c.imageEmbedding,
            title: c.title,
          })),
        },
        { timeout: 10000 }
      );
      res.json({
        targetIssue: { id: target.id, title: target.title },
        nearbyCount: nearby.length,
        duplicates: aiRes.data.duplicates,
        count: aiRes.data.count,
        threshold: aiRes.data.threshold,
      });
    } catch (aiErr) {
      console.warn('AI duplicate check unavailable:', aiErr.message);
      res.status(503).json({
        error: 'AI service unavailable',
        nearbyCount: nearby.length,
        duplicates: [],
      });
    }
  } catch (err) { next(err); }
};