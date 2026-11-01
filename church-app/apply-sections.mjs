// Run once from the church-app folder:  node apply-sections.mjs
// Edits existing files in place (small exact replacements) so your own local changes stay.
// It checks EVERY edit first and writes NOTHING if one doesn't match. Safe to run twice.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const MAP = '[1, 2, 3, 4, 5].map(';

// hook(file, importAnchor, importPath, [function anchors]) -> edits that add useSections()
const hook = (importAnchor, importPath, fns) => [
  { from: importAnchor, to: `${importAnchor}\nimport { useSections } from '${importPath}';` },
  ...fns.map((f) => ({ from: f, to: `${f}\n  const sections = useSections();` })),
];

export const EDITS = {
  // ---------- server ----------
  'server/src/models/Person.js': [
    { from: 'section: { type: Number, min: 1, max: 5 }, // sections 1-5, empty = unassigned', to: 'section: { type: Number, min: 1 }, // 1 to the number of sections (checked in the routes), empty = unassigned' },
  ],
  'server/src/models/Gathering.js': [
    { from: 'section: { type: Number, min: 1, max: 5, required: true },', to: 'section: { type: Number, min: 1, required: true },' },
  ],
  'server/src/models/Settings.js': [
    { from: 'attendanceGoal: { type: Number, default: 0 }, // target people on a Sunday', to: 'attendanceGoal: { type: Number, default: 0 }, // target people on a Sunday\n  sectionCount: { type: Number, default: 5, min: 1, max: 20 }, // number of sections (redes), set by an admin' },
    { from: 'section: { type: Number, min: 1, max: 5, required: true },', to: 'section: { type: Number, min: 1, required: true },' },
  ],
  'server/src/index.js': [
    { from: "import gatheringRoutes from './routes/gatherings.js';", to: "import gatheringRoutes from './routes/gatherings.js';\nimport sectionsRoutes from './routes/sections.js';" },
    { from: "app.use('/api/gatherings', gatheringRoutes);", to: "app.use('/api/gatherings', gatheringRoutes);\napp.use('/api/sections', sectionsRoutes);" },
  ],
  'server/src/routes/people.js': [
    { from: "import { today } from '../util.js';", to: "import { today } from '../util.js';\nimport { isSection } from '../sections.js';" },
    { from: 'data.joinedAt = data.joinedAt || today();', to: "data.joinedAt = data.joinedAt || today();\n  if (data.section !== undefined && !(await isSection(data.section))) return res.status(400).json({ error: 'Esa sección no existe' });" },
    { from: 'const unset = {};', to: "if (data.section !== undefined && !(await isSection(data.section))) return res.status(400).json({ error: 'Esa sección no existe' });\n  const unset = {};" },
  ],
  'server/src/routes/gatherings.js': [
    { from: "import { daysAgo, isDate, isId, plain, shortDate, SECTIONS, today } from '../util.js';", to: "import { daysAgo, isDate, isId, plain, shortDate, today } from '../util.js';\nimport { isSection, sectionList } from '../sections.js';" },
    { from: 'else if (SECTIONS.includes(Number(req.query.section))) q.section = Number(req.query.section);', to: 'else if (await isSection(req.query.section)) q.section = Number(req.query.section);' },
    { from: 'res.json({ weeks, since, ...summarizeGatherings(items), week: summarizeWeek(items, weekBounds()) });', to: 'const secs = await sectionList();\n  res.json({ weeks, since, ...summarizeGatherings(items, secs), week: summarizeWeek(items, weekBounds(), secs) });' },
    { from: 'if (SECTIONS.includes(Number(section))) filter.section = Number(section);', to: 'if (await isSection(section)) filter.section = Number(section);' },
    { from: 'const chosen = SECTIONS.includes(Number(req.body.section)) ? Number(req.body.section) : null;', to: 'const chosen = (await isSection(req.body.section)) ? Number(req.body.section) : null;' },
    { from: "if (!SECTIONS.includes(section)) return res.status(400).json({ error: 'Elige la sección de la reunión' });", to: "if (!(await isSection(section))) return res.status(400).json({ error: 'Elige la sección de la reunión' });" },
    { from: "req.user.role === 'admin' && SECTIONS.includes(Number(req.body.section)) && Number(req.body.section) !== g.section", to: "req.user.role === 'admin' && (await isSection(req.body.section)) && Number(req.body.section) !== g.section" },
  ],
  'server/src/routes/settings.js': [
    { from: "import { isId, SECTIONS } from '../util.js';", to: "import { isId } from '../util.js';\nimport { isSection, sectionList } from '../sections.js';" },
    { from: 'return SECTIONS.map((section) => ({', to: 'return (await sectionList()).map((section) => ({' },
    { from: "if (!SECTIONS.includes(section)) return res.status(400).json({ error: 'Sección inválida' });", to: "if (!(await isSection(section))) return res.status(400).json({ error: 'Sección inválida' });" },
  ],
  'server/src/routes/stats.js': [
    { from: "import { buildTrend } from '../trend.js';", to: "import { buildTrend } from '../trend.js';\nimport { sectionList } from '../sections.js';" },
    { from: 'const sections = [1, 2, 3, 4, 5, null].map((sec) => {', to: 'const sections = [...(await sectionList()), null].map((sec) => {' },
  ],
  // ---------- client ----------
  'client/src/pages/Attendance.jsx': [
    ...hook("import { noAutofill } from '../noAutofill.js';", '../sections.js', ['export default function Attendance() {']),
    { from: MAP, to: 'sections.map(', count: 2 },
  ],
  'client/src/pages/Missing.jsx': [
    ...hook("import PageHeader from '../components/PageHeader.jsx';", '../sections.js', ['export default function Missing() {']),
    { from: '[1, 2, 3, 4, 5, null].map(', to: '[...sections, null].map(' },
  ],
  'client/src/components/PersonForm.jsx': [
    ...hook("import '../personForm.css';", '../sections.js', ['export default function PersonForm({ person, people = [], onSaved, onClose, onDeleted, isAdmin, limited = false, defaults = {} }) {']),
    { from: MAP, to: 'sections.map(' },
  ],
  'client/src/pages/People.jsx': [
    ...hook("import { plain } from '../text.js';", '../sections.js', ['export default function People() {']),
    { from: MAP, to: 'sections.map(' },
    { from: '<option value="">Red 1-8</option>', to: '<option value="">{`Red 1-${sections.length}`}</option>' },
  ],
  'client/src/pages/escuela/Students.jsx': [
    ...hook("import Icon from '../../components/Icon.jsx';", '../../sections.js', ['export default function Students() {']),
    { from: MAP, to: 'sections.map(' },
  ],
  'client/src/pages/Reunion.jsx': [
    ...hook("import '../reunionMenu.css';", '../sections.js', ['export default function Reunion() {']),
    { from: MAP, to: 'sections.map(', count: 2 },
  ],
  'client/src/pages/Reuniones.jsx': [
    ...hook("import '../reunionType.css';", '../sections.js', ['function NewGathering({ isAdmin, people, onCancel, onCreated }) {', 'export default function Reuniones() {']),
    { from: MAP, to: 'sections.map(', count: 2 },
  ],
};

function main() {
  const out = new Map();
  const problems = [];
  for (const [rel, edits] of Object.entries(EDITS)) {
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) { problems.push(`${rel}: no se encontró el archivo`); continue; }
    let text = fs.readFileSync(file, 'utf8');
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    let changed = false;
    for (const e of edits) {
      const to = e.to.replace(/\n/g, eol);
      if (text.includes(to)) continue; // already applied
      const n = text.split(e.from).length - 1;
      const want = e.count || 1;
      if (n !== want) { problems.push(`${rel}: se esperaba ${want} vez/veces y hay ${n}: ${e.from.slice(0, 70)}`); continue; }
      text = text.split(e.from).join(to);
      changed = true;
    }
    if (changed) out.set(file, text);
  }
  if (problems.length) {
    console.error('No se cambió NADA. Revisa esto:\n- ' + problems.join('\n- '));
    process.exit(1);
  }
  for (const [file, text] of out) fs.writeFileSync(file, text);
  console.log(out.size ? `Listo: ${out.size} archivos actualizados.` : 'Ya estaba aplicado, nada que cambiar.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
