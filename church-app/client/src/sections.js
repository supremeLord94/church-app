import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import './sectionColors.css';

// The sections (redes) of the church as [1, 2, ..., n]. The number is set by an admin, so nothing is hardcoded.
// Starts from the last value seen to avoid a flash, then refreshes from the API.
export const DEFAULT_SECTIONS = 5;
let known = null;

export function useSections() {
  const [count, setCount] = useState(known ?? DEFAULT_SECTIONS);
  useEffect(() => {
    let alive = true;
    api('/sections').then((d) => { known = d.count; if (alive) setCount(d.count); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return useMemo(() => Array.from({ length: count }, (_, i) => i + 1), [count]);
}
