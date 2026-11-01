import { Router } from 'express';
import Gathering from '../models/Gathering.js';
import Person from '../models/Person.js';
import Settings from '../models/Settings.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../audit.js';
import { MAX_SECTIONS, sectionCount } from '../sections.js';

const router = Router();
router.use(requireAuth);

// Every role needs the number of sections (forms and filters).
router.get('/', async (_req, res) => res.json({ count: await sectionCount() }));

// Admin: grow or shrink. Shrinking is refused while people or reuniones still belong to the sections that would disappear.
router.put('/', requireRole('admin'), async (req, res) => {
  const count = Number(req.body.count);
  if (!Number.isInteger(count) || count < 1 || count > MAX_SECTIONS) {
    return res.status(400).json({ error: `El número de secciones debe estar entre 1 y ${MAX_SECTIONS}` });
  }
  const before = await sectionCount();
  if (count < before) {
    const over = [{ $match: { section: { $gt: count } } }, { $group: { _id: '$section', n: { $sum: 1 } } }];
    const [people, gatherings] = await Promise.all([Person.aggregate(over), Gathering.aggregate(over)]);
    const used = new Map();
    for (const r of people) used.set(r._id, { people: r.n, gatherings: 0 });
    for (const r of gatherings) used.set(r._id, { people: used.get(r._id)?.people || 0, gatherings: r.n });
    if (used.size) {
      const list = [...used.entries()].sort((a, b) => a[0] - b[0])
        .map(([s, u]) => `Sección ${s}: ${u.people} personas, ${u.gatherings} reuniones`).join('; ');
      return res.status(409).json({ error: `No se puede reducir a ${count} secciones: todavía hay datos en las que sobrarían. Muévelos primero a otra sección. ${list}` });
    }
  }
  await Settings.updateOne({ key: 'main' }, { $set: { sectionCount: count } }, { upsert: true });
  // default leaders of sections that no longer exist (raw update: plain numbers, nothing to cast)
  await Settings.collection.updateOne({ key: 'main' }, { $pull: { sectionLeaders: { section: { $gt: count } } } });
  if (count !== before) {
    await audit(req, { category: 'ajustes', action: 'settings.section-count', summary: `cambió el número de secciones de ${before} a ${count}` });
  }
  res.json({ count });
});

export default router;
