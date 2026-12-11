import { Router } from 'express';
import Person from '../models/Person.js';
import Service from '../models/Service.js';
import Attendance from '../models/Attendance.js';
import Settings from '../models/Settings.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { upcomingBirthdays } from '../birthdays.js';
import { computeMissing } from '../missing.js';
import { buildTrend } from '../trend.js';
import { sectionList } from '../sections.js';

const router = Router();
router.use(requireAuth);

// GET /api/stats/overview?weeks=12
// Trend of recent Sundays, the latest Sunday in detail, and a per-section breakdown.
router.get('/overview', requireRole('admin'), async (req, res) => {
  const weeks = Math.min(Number(req.query.weeks) || 12, 52);
  const services = await Service.find().sort({ date: -1 }).limit(weeks).lean();
  const settings = await Settings.findOne({ key: 'main' }).lean();
  const goal = settings?.attendanceGoal || 0;
  const birthdayPeople = await Person.find({ birthday: { $exists: true, $nin: [null, ''] }, status: { $ne: 'inactive' } })
    .select('firstName lastName phone section status birthday').lean();
  const birthdays = upcomingBirthdays(birthdayPeople); // next 4 weeks
  if (!services.length) return res.json({ goal, trend: [], latest: null, sections: [], birthdays });

  const dates = services.map((s) => s.date);
  const rows = await Attendance.find({ date: { $in: dates } }).populate('person', 'status section joinedAt').lean();

  const trend = buildTrend(dates, rows); // oldest -> newest for charts

  const latestDate = dates[0];
  const members = await Person.find({ status: 'member', joinedAt: { $lte: latestDate } }).select('section').lean();
  const presentToday = new Set(rows.filter((r) => r.date === latestDate && r.person).map((r) => String(r.person._id)));
  const membersPresent = members.filter((m) => presentToday.has(String(m._id)));

  const sections = [...(await sectionList()), null].map((sec) => {
    const total = members.filter((m) => (m.section ?? null) === sec).length;
    const present = membersPresent.filter((m) => (m.section ?? null) === sec).length;
    return { section: sec, total, present, missing: total - present };
  }).filter((s) => s.section !== null || s.total > 0);

  const last = trend[trend.length - 1];
  const prev = trend[trend.length - 2];
  const recent = trend.slice(-4);

  res.json({
    goal,
    birthdays,
    trend,
    latest: {
      ...last,
      membersTotal: members.length,
      membersPresent: membersPresent.length,
      membersMissing: members.length - membersPresent.length,
      deltaVsPrevious: prev ? last.total - prev.total : null,
      averageLast4: Math.round(recent.reduce((n, t) => n + t.total, 0) / recent.length),
    },
    sections,
  });
});

// GET /api/stats/missing
// Every member who missed at least one service in the last 6 weeks, most missed first.
router.get('/missing', requireRole('admin', 'leader'), async (_req, res) => {
  const services = await Service.find().sort({ date: -1 }).limit(60).lean(); // newest first
  const dates = services.map((s) => s.date);
  const rows = dates.length ? await Attendance.find({ date: { $in: dates } }).select('date person').lean() : [];
  const presentBy = {};
  for (const r of rows) (presentBy[r.date] ||= new Set()).add(String(r.person));
  const members = await Person.find({ status: 'member' }).select('firstName lastName phone section joinedAt').lean();
  res.json(computeMissing({ services, presentBy, members }));
});

// GET /api/stats/last-service-missing
// Members not marked present at the latest recorded service, grouped by section (same rule as the Dashboard card).
router.get('/last-service-missing', requireRole('admin', 'leader'), async (_req, res) => {
  const latest = await Service.findOne().sort({ date: -1 }).lean();
  if (!latest) return res.json({ date: null, total: 0, sections: [] });
  const [members, present] = await Promise.all([
    Person.find({ status: 'member', joinedAt: { $lte: latest.date } }).select('firstName lastName phone section').lean(),
    Attendance.find({ date: latest.date }).select('person').lean(),
  ]);
  const here = new Set(present.map((a) => String(a.person)));
  const missing = members.filter((m) => !here.has(String(m._id)));
  const byName = (a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName);
  const sections = [...(await sectionList()), null]
    .map((sec) => ({
      section: sec,
      people: missing.filter((m) => (m.section ?? null) === sec).sort(byName)
        .map((m) => ({ _id: m._id, firstName: m.firstName, lastName: m.lastName, phone: m.phone || '' })),
    }))
    .filter((s) => s.people.length);
  res.json({ date: latest.date, total: missing.length, sections });
});

export default router;
