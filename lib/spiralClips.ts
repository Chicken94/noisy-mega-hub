import snapshot from "../content/spiral-clips.json";

// The home page spiral reads its videos from the Google Sheet "Noisy website – spiral clips" (tab: Clips).
// Columns A–E: Show (Yes/No) · Order · Title · Client · Google Drive link. Only rows marked Yes appear.
// The sheet must be shared as "Anyone with the link can view". Changes show within 5 minutes.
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

// Turns a Drive share link (…/file/d/ID/view) into a link a <video> tag can play.
export function driveSrc(link: string): string {
  const m = link.match(/\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})/);
  const id = m && (m[1] || m[2]);
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : link.trim();
}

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
    if (clips.length) return clips;
    throw new Error("Sheet had no rows marked Yes");
  } catch (e) {
    console.warn("[spiral] using saved clip list:", (e as Error).message);
    return snapshot as Clip[];
  }
}
