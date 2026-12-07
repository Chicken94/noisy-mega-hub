import { existsSync } from "node:fs";
import { join } from "node:path";
import snapshot from "../content/spiral-clips.json";

// The home page spiral reads its videos from the Google Sheet "Noisy website – spiral clips" (tab: Clips).
// Columns A–E: Show (Yes/No) · Order · Title · Client · Google Drive link. Only rows marked Yes appear.
// The sheet must be shared as "Anyone with the link can view". Order, titles and Show/Hide changes appear within 5 minutes.
// If the sheet can't be reached, the page uses content/spiral-clips.json (a copy of the sheet from 7 Dec 2026).
const SHEET_ID = "1FJ7mu5bIrEhbP1r_9jqqoK1YkqVTfadB6PDaA-8R_c4";
const SHEET_TAB = "Clips";
export const REFRESH_SECONDS = 300;

export type Clip = { src: string; title: string; client: string };

function parseCsv(t: string): string[][] {
  const rows: string[][] = [];
  let r: string[] = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { f += '"'; i++; }
      else if (c === '"') q = false;
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { r.push(f); f = ""; }
    else if (c === "\n") { r.push(f); rows.push(r); r = []; f = ""; }
    else if (c !== "\r") f += c;
  }
  if (f || r.length) { r.push(f); rows.push(r); }
  return rows;
}

// Google Drive won't stream video to other websites, so the site keeps its own compressed copy of each clip
// in public/clips/<Drive file ID>.mp4. The sheet's Drive link picks which copy plays.
// A new clip needs its copy added there (540×960 MP4) before it can play.
export function driveSrc(link: string): string {
  const m = link.match(/\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/);
  const id = m && (m[1] || m[2]);
  return id ? `/clips/${id}.mp4` : link.trim();
}

// Skips rows whose video copy isn't in public/clips yet, so they never show as empty cards.
const hasCopy = (c: Clip) => !c.src.startsWith("/clips/") || existsSync(join(process.cwd(), "public", c.src));

export async function getSpiralClips(): Promise<Clip[]> {
  try {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(SHEET_TAB)}`;
    const res = await fetch(url, { next: { revalidate: REFRESH_SECONDS } });
    if (!res.ok) throw new Error(`Sheet answered ${res.status}`);
    const rows = parseCsv(await res.text());
    rows.shift(); // header row
    const clips = rows
      .filter((r) => /^y/i.test((r[0] || "").trim()) && (r[4] || "").trim())
      .sort((a, b) => (Number(a[1]) || 999) - (Number(b[1]) || 999))
      .map((r) => ({ src: driveSrc(r[4]), title: (r[2] || "").trim(), client: (r[3] || "").trim() }));
    const ready = clips.filter(hasCopy);
    if (ready.length) return ready;
    throw new Error("Sheet had no rows marked Yes with a stored copy");
  } catch (e) {
    console.warn("[spiral] using saved clip list:", (e as Error).message);
    return (snapshot as Clip[]).filter(hasCopy);
  }
}
