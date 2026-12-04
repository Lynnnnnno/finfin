import { useEffect, useRef, useState } from "react";
import { ENTER_AT, HOLE, PANELS, T_END, logoPose, panelPose, phases, spiralPoints, spiralRadius, zoomMaxFor } from "../lib/spiral";
import LogoMark from "./LogoMark";

const BG = "#052e26";

const COPY = [
  {
    eyebrow: "finfin",
    title: "Know where you stand in two minutes a month.",
    body: "A monthly net-worth check-in for young Singaporeans. Enter your balances once, then see whether you're on track for your goals.",
  },
  {
    eyebrow: "One number",
    title: "Everything, added up.",
    body: "Bank accounts, digital banks, investments, cards and loans, combined into a single net worth. No bank logins and no transactions to log.",
  },
  {
    eyebrow: "Goals",
    title: "Are you on track?",
    body: "Set goals like a BTO downpayment or an emergency fund. finfin tells you if you're ahead, on track or behind, and what each goal needs a month.",
  },
  {
    eyebrow: "Private",
    title: "Your numbers stay yours.",
    body: "Your data lives on your device. Back it up with an encrypted file you control. AI is off unless you switch it on.",
  },
] as const;

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** For people who ask their device for less motion: the same words, no animation. */
function StaticIntro({ onEnter }: { onEnter: () => void }) {
  return (
    <main className="relative z-10 min-h-screen px-5 py-10 text-white" style={{ background: BG }}>
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center gap-2">
          <LogoMark size={28} />
          <span className="text-xl font-bold tracking-tight">finfin</span>
        </div>
        {COPY.map((c) => (
          <section key={c.title} className="rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/15">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">{c.eyebrow}</p>
            <h2 className="mt-2 text-2xl font-semibold leading-snug">{c.title}</h2>
            <p className="mt-3 leading-relaxed text-white/75">{c.body}</p>
          </section>
        ))}
        <button onClick={onEnter} className="w-full rounded-2xl bg-emerald-500 px-5 py-3.5 text-base font-semibold text-emerald-950 hover:bg-emerald-400">
          Open finfin
        </button>
      </div>
    </main>
  );
}

function SpiralIntro({ onEnter }: { onEnter: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const logo = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const panels = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    let raf = 0;
    let entered = false;

    const render = () => {
      raf = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const total = (wrap.current?.offsetHeight ?? 0) - vh;
      const p = total > 0 ? window.scrollY / total : 0;
      const { t, f } = phases(p);
      const r0 = spiralRadius(vw, vh);
      const panelW = Math.min(520, vw * 0.86);

      for (let k = 0; k < PANELS; k++) {
        const el = panels.current[k];
        if (!el) continue;
        const o = panelPose(k, t, r0);
        el.style.width = `${panelW}px`;
        el.style.transform = `translate(-50%, -50%) translate(${o.x.toFixed(2)}px, ${o.y.toFixed(2)}px) rotate(${o.rotate.toFixed(4)}rad) scale(${o.scale.toFixed(4)})`;
        el.style.opacity = o.opacity.toFixed(3);
        el.style.zIndex = String(o.z);
        el.style.visibility = o.opacity <= 0.01 ? "hidden" : "visible";
      }

      const L = logoPose(t, f, r0, zoomMaxFor(vw, vh));
      const hole = HOLE * L.radius;
      const d = L.radius * 2;
      if (logo.current) {
        const s = logo.current.style;
        s.width = s.height = `${d}px`;
        s.transform = `translate(-50%, -50%) translate(${L.x.toFixed(2)}px, 0)`;
        const mask = `radial-gradient(circle at 50% 50%, transparent ${hole}px, #000 ${hole + 0.75}px)`;
        s.setProperty("-webkit-mask-image", mask);
        s.setProperty("mask-image", mask);
      }
      if (glow.current) {
        const s = glow.current.style;
        s.width = s.height = `${Math.min(d * 2.6, vw * 3)}px`;
        s.transform = `translate(-50%, -50%) translate(${L.x.toFixed(2)}px, 0)`;
        s.opacity = String(Math.max(0, 1 - f * 1.5));
      }
      if (curtain.current) {
        // the curtain has a hole exactly where the logo's hole is, so the app shows through the logo
        const m = `radial-gradient(circle at calc(50% + ${L.x.toFixed(2)}px) 50%, transparent ${hole}px, #000 ${hole + 0.75}px)`;
        curtain.current.style.setProperty("-webkit-mask-image", m);
        curtain.current.style.setProperty("mask-image", m);
      }
      if (word.current) {
        const s = word.current.style;
        s.transform = `translate(-50%, 0) translate(${L.x.toFixed(2)}px, ${(L.radius + 14).toFixed(1)}px)`;
        s.fontSize = `${Math.max(13, Math.min(34, L.radius * 0.4))}px`;
        s.opacity = String(Math.max(0, 1 - f * 3) * Math.min(1, 0.25 + t / 2));
      }
      if (path.current && svg.current) {
        const pts = spiralPoints(t, r0);
        path.current.setAttribute("d", pts.map(([x, y], i) => `${i ? "L" : "M"}${(x + vw / 2).toFixed(1)} ${(y + vh / 2).toFixed(1)}`).join(" "));
        svg.current.style.opacity = String(Math.max(0, 1 - f * 2) * Math.max(0, 1 - Math.max(0, t - 3.2) * 1.1));
      }
      if (hint.current) hint.current.style.opacity = String(Math.max(0, 1 - t * 5));
      if (skip.current) {
        const o = Math.max(0, 1 - f * 3);
        skip.current.style.opacity = String(o);
        skip.current.style.pointerEvents = o < 0.05 ? "none" : "auto";
      }

      if (p >= ENTER_AT && !entered) {
        entered = true;
        onEnter();
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };
    render();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(raf);
    };
  }, [onEnter]);

  return (
    <div ref={wrap} className="relative z-10" style={{ height: "650vh" }}>
      <div className="sticky top-0 h-screen w-full overflow-hidden" style={{ isolation: "isolate" }}>
        <div ref={curtain} className="absolute inset-0" style={{ background: BG }} />

        <div
          ref={glow}
          className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(52,211,153,0.35) 0%, rgba(52,211,153,0) 62%)" }}
        />
        <svg ref={svg} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <path ref={path} fill="none" stroke="#34d399" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>

        <div
          ref={logo}
          className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
          style={{ background: "conic-gradient(from 200deg, #6ee7b7, #10b981, #047857, #34d399, #6ee7b7)" }}
          aria-hidden
        />
        <div ref={word} className="pointer-events-none absolute left-1/2 top-1/2 whitespace-nowrap font-bold tracking-tight text-white" aria-hidden>
          finfin
        </div>

        {COPY.map((c, k) => (
          <section
            key={c.title}
            ref={(el) => {
              panels.current[k] = el;
            }}
            aria-label={c.title}
            className="pointer-events-none absolute left-1/2 top-1/2 rounded-3xl bg-[#0b3d33] p-7 text-white shadow-2xl ring-1 ring-white/15 will-change-transform"
          >
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">{c.eyebrow}</p>
            <h2 className="mt-2 text-[1.7rem] font-semibold leading-tight">{c.title}</h2>
            <p className="mt-3 text-base leading-relaxed text-white/75">{c.body}</p>
          </section>
        ))}

        <div ref={hint} className="pointer-events-none absolute inset-x-0 bottom-8 z-[200] flex flex-col items-center gap-1 text-xs font-medium uppercase tracking-widest text-emerald-200/80">
          Scroll
          <span className="animate-bounce text-lg leading-none" aria-hidden>
            ↓
          </span>
        </div>

        <button
          ref={skip}
          onClick={onEnter}
          className="absolute right-4 top-4 z-[200] rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/20 backdrop-blur hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          Skip to the app
        </button>
      </div>
    </div>
  );
}

export default function Landing({ onEnter }: { onEnter: () => void }) {
  const reduced = useReducedMotion();
  return reduced ? <StaticIntro onEnter={onEnter} /> : <SpiralIntro onEnter={onEnter} />;
}

export { T_END };
