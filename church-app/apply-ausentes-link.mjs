// Run once from the church-app folder:  node apply-ausentes-link.mjs
// Adds the "Faltaron el último domingo" button to the Ausentes page (admin and leader already reach that page).
// Checks every edit first and writes NOTHING if one doesn't match. Safe to run twice.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const rel = 'client/src/pages/Missing.jsx';
const file = path.join(root, rel);
if (!fs.existsSync(file)) { console.error(`${rel}: no se encontró el archivo`); process.exit(1); }
let text = fs.readFileSync(file, 'utf8');
const eol = text.includes('\r\n') ? '\r\n' : '\n';

const EDITS = [
  { from: "import { api, formatDate, fullName } from '../api.js';", to: "import { useNavigate } from 'react-router-dom';\nimport { api, formatDate, fullName } from '../api.js';" },
  { from: 'export default function Missing() {', to: 'export default function Missing() {\n  const navigate = useNavigate();' },
  {
    from: ": 'Miembros que faltaron a algún servicio en las últimas 6 semanas.'}\n      />",
    to: ": 'Miembros que faltaron a algún servicio en las últimas 6 semanas.'}\n      >\n        <button className=\"primary\" onClick={() => navigate('/ausentes/ultimo-domingo')}>Faltaron el último domingo</button>\n      </PageHeader>",
  },
];

const problems = [];
let changed = false;
for (const e of EDITS) {
  const from = e.from.replace(/\n/g, eol);
  const to = e.to.replace(/\n/g, eol);
  if (text.includes(to)) continue;
  const n = text.split(from).length - 1;
  if (n !== 1) { problems.push(`se esperaba 1 vez y hay ${n}: ${e.from.slice(0, 70)}`); continue; }
  text = text.replace(from, () => to);
  changed = true;
}
if (problems.length) { console.error('No se cambió NADA. Revisa esto:\n- ' + problems.join('\n- ')); process.exit(1); }
if (changed) fs.writeFileSync(file, text);
console.log(changed ? 'Listo: Missing.jsx actualizado.' : 'Ya estaba aplicado, nada que cambiar.');
