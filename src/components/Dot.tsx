import { useEffect, useRef } from 'react';

export type Pose =
  | 'idle' | 'jump' | 'checklist' | 'investigate' | 'read' | 'music' | 'books'
  | 'laptop' | 'web' | 'brain' | 'summary' | 'idea' | 'rest';

/** Accesorios de cada pose (guía de poses: lupa, libro, auriculares, pila de libros, laptop, etc.). */
function Props({ pose }: { pose: Pose }) {
  switch (pose) {
    case 'checklist':
      return (
        <g className="dot-prop from-right">
          <rect x="132" y="22" width="52" height="64" rx="7" className="p-card" />
          {[0, 1, 2].map((i) => (
            <g key={i} style={{ animationDelay: `${0.25 + i * 0.22}s` }} className="p-tick">
              <path d="M141 40l4 4 7-8" className="p-line" transform={`translate(0 ${i * 17})`} />
              <path d="M158 40h18" className="p-line thin" transform={`translate(0 ${i * 17})`} />
            </g>
          ))}
        </g>
      );
    case 'investigate':
      return (
        <>
          <g className="dot-prop from-right">
            <rect x="120" y="-6" width="76" height="50" rx="7" className="p-card" />
            <circle cx="134" cy="8" r="5" className="p-line thin" />
            <path d="M138 12l5 5" className="p-line thin" />
            <path d="M126 24h58M126 33h40" className="p-line thin" />
          </g>
          <g className="dot-prop lens">
            <circle cx="120" cy="82" r="22" className="p-glass" />
            <path d="M136 98l20 20" className="p-line thick" />
          </g>
        </>
      );
    case 'read':
      return (
        <g className="dot-prop from-bottom">
          <path d="M44 108l36-8 36 8v26l-36-8-36 8z" className="p-card" />
          <path d="M80 100v26" className="p-line thin" />
          <path d="M52 114l22-5M52 122l22-5M108 114l-22-5M108 122l-22-5" className="p-line thin" />
        </g>
      );
    case 'music':
      return (
        <>
          <g className="dot-prop">
            <path d="M18 62C18 18 142 18 142 62" className="p-line thick" fill="none" />
            <rect x="8" y="58" width="16" height="30" rx="7" className="p-card strong" />
            <rect x="136" y="58" width="16" height="30" rx="7" className="p-card strong" />
          </g>
          <g className="p-notes">
            <path d="M166 40v-22l12-3v20" className="p-line" />
            <circle cx="162" cy="40" r="4.5" className="p-fill" />
            <circle cx="174" cy="35" r="4.5" className="p-fill" />
            <path d="M-12 30v-16l9-2v15" className="p-line" />
            <circle cx="-15" cy="30" r="3.5" className="p-fill" />
            <circle cx="-6" cy="27" r="3.5" className="p-fill" />
          </g>
        </>
      );
    case 'books':
      return (
        <g className="dot-prop from-right">
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${i % 2 ? 130 : 136} ${96 - i * 22})`} style={{ animationDelay: `${i * 0.18}s` }} className="p-book">
              <rect width="52" height="20" rx="3" className="p-card strong" />
              <path d="M6 5v10M12 5v10" className="p-line thin" />
            </g>
          ))}
        </g>
      );
    case 'laptop':
      return (
        <g className="dot-prop from-right">
          <path d="M104 86l10-34h58l10 34z" className="p-card strong" />
          <path d="M96 86h102l4 12H92z" className="p-card" />
          <path d="M143 64l-5 12h10z" className="p-fill" />
        </g>
      );
    case 'web':
      return (
        <>
          <g className="dot-prop from-right">
            <rect x="118" y="-8" width="68" height="46" rx="7" className="p-card" />
            <circle cx="152" cy="15" r="14" className="p-line thin" fill="none" />
            <ellipse cx="152" cy="15" rx="6" ry="14" className="p-line thin" fill="none" />
            <path d="M138 15h28" className="p-line thin" />
          </g>
          <g className="dot-prop from-left">
            <rect x="-34" y="6" width="50" height="34" rx="6" className="p-card" />
            <path d="M-26 18h34M-26 27h22" className="p-line thin" />
          </g>
        </>
      );
    case 'brain':
      return (
        <g className="dot-prop from-top p-brain">
          <path d="M62 -4c-12-2-18 10-12 18-8 4-6 18 4 18 2 8 14 10 18 2 6 6 18 2 18-8 10-2 12-16 2-20 2-10-10-16-18-8-3-2-8-3-12-2z" className="p-card" />
          <path d="M80 2v28M70 12c6 0 6 8 0 8M90 10c-6 0-6 8 0 8" className="p-line thin" fill="none" />
        </g>
      );
    case 'summary':
      return (
        <g className="dot-prop from-right">
          <rect x="130" y="14" width="56" height="62" rx="7" className="p-card" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(0 ${i * 17})`}>
              <rect x="139" y="26" width="9" height="9" rx="2" className="p-line thin" fill="none" />
              <path d="M156 31h20" className="p-line thin" />
            </g>
          ))}
        </g>
      );
    case 'idea':
      return (
        <g className="dot-prop from-top p-bulb">
          <path d="M80 -22c-12 0-20 8-20 19 0 8 5 11 7 16h26c2-5 7-8 7-16 0-11-8-19-20-19z" className="p-card strong" />
          <path d="M72 18h16M74 24h12" className="p-line thin" />
          <path d="M80-38v-8M52-28l-6-6M108-28l6-6M44-6h-9M116-6h9" className="p-line thin rays" />
        </g>
      );
    case 'rest':
      return (
        <g className="p-zzz">
          <text x="124" y="22" className="p-text s1">z</text>
          <text x="138" y="6" className="p-text s2">z</text>
          <text x="154" y="-12" className="p-text s3">Z</text>
        </g>
      );
    default:
      return null;
  }
}

/** Dot: ovoide con dos ojos. Los ojos siguen el puntero; el cuerpo se pinta con los tokens de color del tema. */
export function Dot({ pose }: { pose: Pose }) {
  const eyes = useRef<SVGGElement>(null);
  const root = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const svg = root.current, g = eyes.current;
        if (!svg || !g) return;
        const r = svg.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height * 0.5);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 220);
        g.style.transform = `translate(${(dx / d) * 6 * k}px, ${(dy / d) * 5 * k}px)`;
      });
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); };
  }, []);

  const closed = pose === 'rest' || pose === 'music';
  return (
    <svg ref={root} className={`mascot dot-${pose}`} viewBox="-50 -52 270 200" role="img" aria-label="Dot, tu compañero de investigación">
      <defs>
        <radialGradient id="dot-body" cx="34%" cy="28%" r="85%">
          <stop offset="0" className="g0" />
          <stop offset=".55" className="g1" />
          <stop offset="1" className="g2" />
        </radialGradient>
      </defs>
      <ellipse cx="80" cy="138" rx="62" ry="7" className="dot-shadow" />
      <g className="dot-sway">
        <path className="dot-body" d="M88 10C100 10 112 28 130 66c14 30 22 40 22 52 0 12-12 16-30 16H40c-20 0-32-4-32-16 0-10 14-26 34-64C58 24 74 10 88 10z" />
        <path className="dot-shine" d="M72 28c-8 14-20 34-30 56" />
        <g ref={eyes} className="dot-eyes">
          {closed ? (
            <>
              <path d="M50 72q10-9 20 0" className="dot-lid" />
              <path d="M82 82q10-9 20 0" className="dot-lid" />
            </>
          ) : (
            <g className="dot-blink">
              <ellipse cx="60" cy="70" rx="10.5" ry="15" className="dot-eye" transform="rotate(-8 60 70)" />
              <ellipse cx="92" cy="80" rx="10.5" ry="15" className="dot-eye" transform="rotate(-6 92 80)" />
              <ellipse cx="57.5" cy="64" rx="2" ry="2.8" className="dot-glint" />
              <ellipse cx="89.5" cy="74" rx="2" ry="2.8" className="dot-glint" />
            </g>
          )}
        </g>
        <Props pose={pose} />
      </g>
    </svg>
  );
}
