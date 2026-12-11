// Mexican numbers: 10 digits shown as (664) 123-4567. Accepts +52 / 521 prefixes.
// Anything that doesn't fit is shown as typed.
export function formatPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('521')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('52')) d = d.slice(2);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(raw || '').trim();
}
