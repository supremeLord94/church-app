import { formatDate } from './api.js';
import { formatPhone } from './phone.js';

// Builds the PDF in the browser and saves it to the user's downloads. jsPDF is loaded only when needed.
export async function downloadMissingPdf(data) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const LINE = 18;
  let y = M;
  const ensure = (need) => { if (y + need > H - M) { doc.addPage(); y = M; } };

  const when = formatDate(data.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Familia Real: miembros que faltaron', M, y);
  y += 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Servicio del ${when} - ${data.total} ${data.total === 1 ? 'persona' : 'personas'}`, M, y);
  y += 28;

  for (const s of data.sections) {
    ensure(LINE * 3);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`${s.section ? `Sección ${s.section}` : 'Sin sección'} (${s.people.length})`, M, y);
    y += 6;
    doc.setDrawColor(200);
    doc.line(M, y, W - M, y);
    y += LINE;
    doc.setFontSize(11);
    for (const p of s.people) {
      ensure(LINE);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0);
      doc.text(`${p.firstName} ${p.lastName}`, M, y);
      if (p.phone) {
        doc.text(formatPhone(p.phone), W - M, y, { align: 'right' });
      } else {
        doc.setTextColor(140);
        doc.text('Sin teléfono', W - M, y, { align: 'right' });
        doc.setTextColor(0);
      }
      y += LINE;
    }
    y += 10;
  }
  doc.save(`faltaron-${data.date}.pdf`);
}
