import Settings from './models/Settings.js';

export const DEFAULT_SECTIONS = 5;
export const MAX_SECTIONS = 20;
export const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

// How many sections (redes) the church has. An admin changes it from Reuniones > Líderes de sección.
export async function sectionCount() {
  const s = await Settings.findOne({ key: 'main' }).select('sectionCount').lean();
  return s?.sectionCount || DEFAULT_SECTIONS;
}
export const sectionList = async () => range(await sectionCount());

// True when n is a whole number from 1 to the current number of sections.
export async function isSection(n) {
  const v = Number(n);
  return Number.isInteger(v) && v >= 1 && v <= (await sectionCount());
}
