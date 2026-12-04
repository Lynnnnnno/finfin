import { useEffect, useRef, useState } from "react";
import { ENTER_AT, HOLE, PANELS, T_END, logoPose, panelPose, phases, restOffset, rings, zoomMaxFor } from "../lib/zoom";
import LogoMark, { RING_GRADIENT } from "./LogoMark";

const INK = "#1f2147";
const SOFT = "#52567a";
const BG = "#fff7f0";
// Soft pastel blobs: peach, lavender, sky and butter yellow on warm cream.
const BLOBS = [
  "radial-gradient(48% 42% at 12% 18%, #ffd2c0 0%, rgba(255,210,192,0) 70%)",
  "radial-gradient(44% 40% at 88% 20%, #d8ccff 0%, rgba(216,204,255,0) 70%)",
  "radial-gradient(50% 44% at 80% 88%, #c4e6ff 0%, rgba(196,230,255,0) 70%)",
  "radial-gradient(42% 38% at 14% 86%, #ffe9a6 0%, rgba(255,233,166,0) 70%)",
  "radial-gradient(34% 30% at 50% 52%, #ffe0ef 0%, rgba(255,224,239,0) 70%)",
].join(", ");
const RING_COLOURS = ["#ff9b85", "#a99bff", "#6fbfff"];

const COPY = [
  {
    eyebrow: "finfin",
    chip: { bg: "#ffe3dc", fg: "#b9402a" },
    title: "Know where you stand in two minutes a month.",
    body: "A monthly net-worth check-in for young Singaporeans. Enter your balances once, then see whether you're on track for your goals.",
  },
  {
    eyebrow: "One number",
    chip: { bg: "#e9e3ff", fg: "#5638c9" },
    title: "Everything, added up.",
    body: "Bank accounts, digital banks, investments, cards and loans, combined into a single net worth. No bank logins and no transactions to log.",
  },
  {
    eyebrow: "Goals",
    chip: { bg: "#dcefff", fg: "#17609f" },
    title: "Are you on track?",
    body: "Set goals like a BTO downpayment or an emergency fund. finfin tells you if you're ahead, on track or behind, and what each goal needs a month.",
  },
  {
    eyebrow: "Private",
    chip: { bg: "#fff0c2", fg: "#8a5a00" },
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

function Card({ c, className, style, ref }: { c: (typeof COPY)[number]; className?: string; style?: React.CSSProperties; ref?: React.Ref<HTMLElement> }) {
  return (
    <section
      ref={ref}
      aria-label={c.title}
      className={`rounded-[28px] bg-white p-7 shadow-[0_24px_60px_-24px_rgba(86,56,201,0.35)] ring-1 ring-black/5 ${className ?? ""}`}
      style={{ color: INK, ...style }}
    >
      <span className="inline-block rounded-full px-3 py-1 text-xs font-semibold" style={{ background: c.chip.bg, color: c.chip.fg }}>
        {c.eyebrow}
      </span>
      <h2 className="mt-3 text-[1.7rem] font-semibold leading-tight">{c.title}</h2>
      <p className="mt-3 text-base leading-relaxed" style={{ color: SOFT }}>
        {c.body}
      </p>
    </section>
  );
}

/** For people who ask their device for less motion: the same words, no animation. */
function StaticIntro({ onEnter }: { onEnter: () => void }) {
  return (
    <main className="relative z-10 min-h-screen px-5 py-10" style={{ background: `${BLOBS}, ${BG}`, color: INK }}>
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center gap-2">
          <LogoMark size={30} />
          <span className="text-xl font-bold tracking-tight">finfin</span>
        </div>
        {COPY.map((c) => (
          <Card key={c.title} c={c} />
        ))}
        <button onClick={onEnter} className="w-full rounded-2xl bg-indigo-600 px-5 py-3.5 text-base font-semibold text-white hover:bg-indigo-700">
          Open finfin
        </button>
      </div>
    </main>
  );
}

function ZoomIntro({ onEnter }: { onEnter: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const blobs = useRef<HTMLDivElement>(null);
  const ringSvg = useRef<SVGSVGElement>(null);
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
      const panelW = Math.min(520, vw * 0.88);

      for (let k = 0; k < PANELS; k++) {
        const el = panels.current[k];
        if (!el) continue;
        const o = panelPose(k, t);
        el.style.width = `${panelW}px`;
        el.style.transform = `translate(-50%, -50%) translateY(26px) scale(${o.scale.toFixed(4)})`;
        el.style.opacity = o.opacity.toFixed(3);
        el.style.zIndex = String(o.z);
        el.style.visibility = o.opacity <= 0.01 ? "hidden" : "visible";
      }

      const L = logoPose(t, f, restOffset(vh), zoomMaxFor(vw, vh));
      const hole = HOLE * L.radius;
      const d = L.radius * 2;
      if (logo.current) {
        const s = logo.current.style;
        s.width = s.height = `${d}px`;
        s.transform = `translate(-50%, -50%) translateY(${L.y.toFixed(2)}px)`;
        const mask = `radial-gradient(circle at 50% 50%, transparent ${hole}px, #000 ${hole + 0.75}px)`;
        s.setProperty("-webkit-mask-image", mask);
        s.setProperty("mask-image", mask);
      }
      if (glow.current) {
        const s = glow.current.style;
        s.width = s.height = `${Math.min(d * 3, vw * 3)}px`;
        s.transform = `translate(-50%, -50%) translateY(${L.y.toFixed(2)}px)`;
        s.opacity = String(Math.max(0, 1 - f * 4));
      }
      if (curtain.current) {
        // the curtain has a hole exactly where the logo's hole is, so the app shows through the logo
        const m = `radial-gradient(circle at 50% calc(50% + ${L.y.toFixed(2)}px), transparent ${hole}px, #000 ${hole + 0.75}px)`;
        curtain.current.style.setProperty("-webkit-mask-image", m);
        curtain.current.style.setProperty("mask-image", m);
      }
      if (blobs.current) blobs.current.style.transform = `translateY(${(-t * 10).toFixed(1)}px) scale(${(1 + 0.1 * (t / T_END)).toFixed(4)})`;
      if (word.current) {
        const s = word.current.style;
        s.transform = `translate(-50%, 0) translateY(${(L.y + L.radius + 10).toFixed(1)}px)`;
        s.fontSize = `${Math.max(15, Math.min(30, L.radius * 0.42))}px`;
        // shown on the first screen and again when the logo settles; hidden while the cards are read
        const first = Math.max(0, 1 - t / 0.7);
        const last = Math.max(0, (t - 3.5) / 0.5) * Math.max(0, 1 - f * 3);
        s.opacity = String(Math.max(first, last));
      }
      if (ringSvg.current) {
        const rs = rings(t);
        ringSvg.current.querySelectorAll("circle").forEach((c, i) => {
          c.setAttribute("r", rs[i].radius.toFixed(1));
          c.setAttribute("opacity", (rs[i].opacity * Math.max(0, 1 - f * 2)).toFixed(3));
        });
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
        <div ref={curtain} className="absolute inset-0 overflow-hidden" style={{ background: BG }}>
          <div ref={blobs} className="absolute inset-[-8%]" style={{ background: BLOBS }} />
        </div>

        <svg ref={ringSvg} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          {RING_COLOURS.map((c) => (
            <circle key={c} cx="50%" cy="50%" r="100" fill="none" stroke={c} strokeWidth="2" opacity="0" />
          ))}
        </svg>

        <div
          ref={glow}
          className="pointer-events-none absolute left-1/2 top-1/2 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(255,160,130,0.32) 0%, rgba(255,160,130,0) 62%)" }}
        />
        <div ref={logo} className="pointer-events-none absolute left-1/2 top-1/2 rounded-full" style={{ background: RING_GRADIENT, boxShadow: "0 10px 40px -10px rgba(124,92,255,0.45)" }} aria-hidden />
        <div ref={word} className="pointer-events-none absolute left-1/2 top-1/2 whitespace-nowrap font-bold tracking-tight" style={{ color: INK }} aria-hidden>
          finfin
        </div>

        {COPY.map((c, k) => (
          <Card
            key={c.title}
            c={c}
            ref={(el) => {
              panels.current[k] = el;
            }}
            className="pointer-events-none absolute left-1/2 top-1/2 will-change-transform"
          />
        ))}

        <div ref={hint} className="pointer-events-none absolute inset-x-0 bottom-8 z-[200] flex flex-col items-center gap-1 text-xs font-medium uppercase tracking-widest" style={{ color: SOFT }}>
          Scroll
          <span className="animate-bounce text-lg leading-none" aria-hidden>
            ↓
          </span>
        </div>

        <button
          ref={skip}
          onClick={onEnter}
          className="absolute right-4 top-4 z-[200] rounded-full bg-white/90 px-4 py-2 text-sm font-medium shadow-sm ring-1 ring-black/10 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          style={{ color: INK }}
        >
          Skip to the app
        </button>
      </div>
    </div>
  );
}

export default function Landing({ onEnter }: { onEnter: () => void }) {
  const reduced = useReducedMotion();
  return reduced ? <StaticIntro onEnter={onEnter} /> : <ZoomIntro onEnter={onEnter} />;
}
