"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Logo from "./Logo";
import type { Clip } from "../../lib/spiralClips";

const PER_TURN = 16;   // cards around one full turn
const SPEED = 0.18;    // cards per second passing centre stage (lower = slower)
const MIN_CARDS = 64;  // repeats the list if it's shorter, so the spiral stays full
const SMALL = 0.6;     // resting size; hovering grows a card back to full size

export default function Spiral({ clips }: { clips: Clip[] }) {
  const items = useMemo(() => {
    if (!clips.length) return [];
    const out: Clip[] = [];
    while (out.length < Math.max(MIN_CARDS, clips.length)) out.push(clips[out.length % clips.length]);
    return out;
  }, [clips]);

  const hero = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cardEls = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [soundOK, setSoundOK] = useState(false);
  const [paused, setPaused] = useState(false);
  const activeRef = useRef<number | null>(null);
  const soundRef = useRef(false);
  const pausedRef = useRef(false);
  activeRef.current = active; soundRef.current = soundOK; pausedRef.current = paused;

  const video = (i: number) => cardEls.current[i]?.querySelector("video") ?? null;

  function unmute(i: number) {
    const v = video(i); if (!v) return;
    v.muted = false; v.volume = 1;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  }
  function activate(i: number) {
    if (activeRef.current !== null && activeRef.current !== i) deactivate(activeRef.current);
    activeRef.current = i; setActive(i);
    const v = video(i);
    if (v) { try { v.currentTime = 0; } catch {} }
    if (soundRef.current) unmute(i); else v?.play().catch(() => {});
  }
  function deactivate(i: number) {
    if (activeRef.current !== i) return;
    const v = video(i); if (v) v.muted = true;
    activeRef.current = null; setActive(null);
  }
  function unlock() {
    if (soundRef.current) return;
    soundRef.current = true; setSoundOK(true);
    if (activeRef.current !== null) unmute(activeRef.current);
  }

  // Browsers only allow sound after the visitor has clicked, tapped or typed once.
  useEffect(() => {
    const on = () => unlock();
    document.addEventListener("pointerdown", on, { once: true });
    document.addEventListener("keydown", on, { once: true });
    return () => { document.removeEventListener("pointerdown", on); document.removeEventListener("keydown", on); };
  }, []);

  // The spiral: card i sits (i - s) steps along the helix from centre stage.
  useEffect(() => {
    const h = hero.current, st = stage.current;
    if (!h || !st || !items.length) return;
    const N = items.length, STEP = 360 / PER_TURN;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { pausedRef.current = true; setPaused(true); }
    let R = 500, H = 300, PITCH = 30;
    const size = () => {
      const vw = innerWidth, vh = innerHeight, mob = vw < 600;
      H = Math.max(110, Math.min(vh * (mob ? 0.24 : 0.32), mob ? vw * 0.5 : 380) * SMALL);
      R = vw * (mob ? 0.8 : 0.47);                 // wide enough that the turn reaches both screen edges
      PITCH = (H * 1.6) / PER_TURN;
      st.style.perspective = Math.max(900, R * 2.6) + "px";
      h.style.setProperty("--w", (H * 9) / 16 + "px");
      h.style.setProperty("--h", H + "px");
      h.style.setProperty("--lw", Math.min(vw * (mob ? 0.62 : 0.3), vh * 0.42, 500) * 0.7 + "px");
    };
    const ro = new ResizeObserver(size); ro.observe(h); size();

    const lift = new Array(N).fill(1), playing = new Array(N).fill(false);
    let s = 0, vel = SPEED, last = performance.now(), raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const target = pausedRef.current || activeRef.current !== null ? 0 : SPEED;
      vel += (target - vel) * Math.min(1, dt * 3);   // ease in and out of stops
      s += vel * dt;
      for (let i = 0; i < N; i++) {
        const el = cardEls.current[i]; if (!el) continue;
        let p = (((i - s) % N) + N) % N; if (p > N / 2) p -= N;
        const a = p * STEP, y = p * PITCH, front = Math.cos((a * Math.PI) / 180);
        lift[i] += ((i === activeRef.current ? 1 / SMALL : 1) - lift[i]) * Math.min(1, dt * 9);   // smooth grow and shrink
        const pop = (lift[i] - 1) * 90;                // nudge forward so neighbours don't cover it
        el.style.transform = `translateY(${y}px) rotateY(${a}deg) translateZ(${R + pop}px) scale(${lift[i].toFixed(3)})`;
        const op = Math.max(0, Math.min(1, (front + 0.35) / 0.9)) * Math.max(0, 1 - Math.abs(y) / (innerHeight * 0.95));
        el.style.opacity = op.toFixed(3);
        el.style.pointerEvents = op > 0.35 && front > 0 ? "auto" : "none";
        const v = el.querySelector("video");
        if (v && v.readyState >= 2 && !el.classList.contains("ok")) el.classList.add("ok");   // catches videos that loaded before the page's script
        const want = op > 0.05 && front > -0.2;        // only decode videos you can see
        if (v && want && !playing[i]) { playing[i] = true; v.play().catch(() => {}); }
        else if (v && !want && playing[i] && i !== activeRef.current) { playing[i] = false; v.pause(); }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [items]);

  const cur = active !== null ? items[active] : null;

  return (
    <section className={"sp" + (active !== null ? " sp-on" : "")} ref={hero} aria-label="Selected client work"
      onClick={() => { if (activeRef.current !== null) deactivate(activeRef.current); }}>
      <div className="sp-stage" ref={stage}>
        <div className="sp-helix">
          <h1 className="sp-core"><Logo /><span className="sp-sr">Noisy Creative Studio</span></h1>
          {items.map((c, i) => (
            <button key={i} type="button" className={"sp-card" + (i === active ? " on" : "")}
              ref={(el) => { cardEls.current[i] = el; }}
              aria-label={`${c.title}${c.client ? ", " + c.client : ""}`}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") activate(i); }}
              onPointerLeave={(e) => { if (e.pointerType === "mouse") deactivate(i); }}
              onFocus={() => activate(i)} onBlur={() => deactivate(i)}
              onClick={(e) => {
                e.stopPropagation(); unlock();
                if (activeRef.current === i && (e.nativeEvent as PointerEvent).pointerType !== "mouse") { deactivate(i); return; }
                activate(i);
              }}>
              <video src={c.src} muted loop playsInline preload="metadata"
                onLoadedData={(e) => e.currentTarget.parentElement?.classList.add("ok")} />
              <span className="sp-tc"><b>{c.title}</b>{c.client && <small>{c.client}</small>}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="sp-fade" />

      <header className="sp-top">
        <a className="sp-mark" href="/"><span className="sp-wd">Noisy</span><span className="sp-nw">Creative Studio</span></a>
        <a className="sp-mail" href="mailto:Hello@noisystudio.com.au">Hello@noisystudio.com.au</a>
      </header>

      <div className={"sp-cap" + (cur ? " show" : "")} aria-live="polite">
        <b>{cur?.title}</b><span>{cur?.client}</span>
      </div>
      <p className={"sp-hint" + (soundOK ? " gone" : "")}>Click anywhere once to switch sound on</p>
      <div className="sp-ctl">
        <button type="button" aria-pressed={soundOK} aria-label="Sound on hover" title="Sound on hover"
          onClick={(e) => {
            e.stopPropagation();
            if (!soundRef.current) { unlock(); return; }
            soundRef.current = false; setSoundOK(false);
            if (activeRef.current !== null) { const v = video(activeRef.current); if (v) v.muted = true; }
          }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" opacity={soundOK ? 1 : 0.3} />
          </svg>
        </button>
        <button type="button" aria-pressed={paused} aria-label={paused ? "Play spiral" : "Pause spiral"} title={paused ? "Play spiral" : "Pause spiral"}
          onClick={(e) => { e.stopPropagation(); pausedRef.current = !paused; setPaused(!paused); }}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {paused ? <path d="M7 5l12 7-12 7z" /> : <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></>}
          </svg>
        </button>
      </div>
    </section>
  );
}
