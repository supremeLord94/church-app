import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate } from '../api.js';
import PageHeader from '../components/PageHeader.jsx';
import { formatPhone } from '../phone.js';
import { downloadMissingPdf } from '../missingPdf.js';

export default function LastSunday() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/stats/last-service-missing').then(setData).catch((e) => setError(e.message)); }, []);

  async function savePdf() {
    setBusy(true);
    try { await downloadMissingPdf(data); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="stack">
      <PageHeader
        back={<Link className="back" to="/ausentes">← Ausentes</Link>}
        title="Ultimo domingo"
        sub={data?.date ? `Servicio del ${formatDate(data.date)} · ${data.total} ${data.total === 1 ? 'persona' : 'personas'}` : undefined}
      >
        {data?.total > 0 && <button className="primary" onClick={savePdf} disabled={busy}>{busy ? 'Generando…' : 'Descargar PDF'}</button>}
      </PageHeader>

      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">Cargando…</p>}
      {data && !data.date && <p className="card muted">Todavía no hay domingos registrados.</p>}
      {data?.date && data.total === 0 && <p className="card">Todos los miembros asistieron a este servicio.</p>}

      {data?.sections.map((s) => (
        <section key={s.section ?? 'none'} className="card">
          <div className="row between wrap">
            <h2 className="sectionHead">{s.section ? `Sección ${s.section}` : 'Sin sección'}</h2>
            <span className="muted small">{s.people.length} {s.people.length === 1 ? 'persona' : 'personas'}</span>
          </div>
          <ul className="rec-list">
            {s.people.map((p) => (
              <li key={p._id}>
                <span className="name">{p.firstName} {p.lastName}</span>
                {p.phone ? <a href={`tel:${p.phone}`}>{formatPhone(p.phone)}</a> : <span className="muted small">Sin teléfono</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
