import { useEffect, useRef } from 'react';

export type Pose =
  | 'idle' | 'jump' | 'checklist' | 'investigate' | 'read' | 'music' | 'books'
  | 'laptop' | 'web' | 'brain' | 'summary' | 'idea' | 'rest';

/** Accesorios de cada pose. Dibujo suave con acentos de color; las animaciones son lentas (varios segundos por ciclo). */
function Props({ pose }: { pose: Pose }) {
  switch (pose) {
    case 'checklist':
      return (
        <g className="dot-prop from-right">
          <rect x="128" y="22" width="64" height="78" rx="9" className="p-card" />
          <rect x="147" y="13" width="26" height="14" rx="6" className="p-card strong" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(0 ${i * 21})`}>
              <rect x="138" y="42" width="12" height="12" rx="3.5" className="p-line thin" fill="none" />
              <path d="M140.5 48l3.2 3.4 5.2-6.4" className="p-acc-line p-tickdraw" style={{ ['--d' as string]: `${0.8 + i * 1.8}s` }} />
              <path d="M157 48h24" className="p-line thin" />
            </g>
          ))}
        </g>
      );
    case 'investigate':
      return (
        <>
          <g className="dot-prop from-right">
            <rect x="118" y="14" width="84" height="66" rx="9" className="p-card" />
            <rect x="127" y="24" width="30" height="6" rx="3" className="p-acc-fill" />
            <path d="M127 40h66M127 50h52M127 60h60M127 70h38" className="p-line thin" />
          </g>
          <g className="dot-prop lens-wrap">
            <g className="lens">
              <circle cx="138" cy="98" r="22" className="p-glass" />
              <path d="M126 88a16 16 0 0 1 12-6" className="p-gleam" />
              <path d="M154 114l22 22" className="p-line thick" />
            </g>
          </g>
        </>
      );
    case 'read':
      return (
        <g className="dot-prop from-bottom">
          <path d="M34 112c16-8 32-8 46 0 14-8 30-8 46 0v32c-16-8-32-8-46 0-14-8-30-8-46 0z" className="p-card" />
          <path d="M80 112v32" className="p-line thin" />
          <path d="M44 120c10-4 20-4 30 0M44 128c10-4 20-4 30 0M86 120c10-4 20-4 30 0M86 128c10-4 20-4 30 0" className="p-line thin" />
          <path d="M80 112c14-8 30-8 46 0v32c-16-8-32-8-46 0z" className="p-card page-flip" />
        </g>
      );
    case 'music':
      return (
        <>
          <g className="dot-prop">
            <path d="M12 74C12 4 148 4 148 74" className="p-line thick" fill="none" />
            <rect x="2" y="66" width="20" height="38" rx="9" className="p-card strong" />
            <rect x="138" y="66" width="20" height="38" rx="9" className="p-card strong" />
            <circle cx="12" cy="85" r="4" className="p-acc-fill" />
            <circle cx="148" cy="85" r="4" className="p-acc-fill" />
          </g>
          <g className="p-notes">
            <path d="M172 52v-24l13-4v24" className="p-acc-line" />
            <circle cx="167" cy="53" r="5" className="p-acc-fill" />
            <circle cx="180" cy="48" r="5" className="p-acc-fill" />
          </g>
          <g className="p-notes n2">
            <path d="M-20 48v-18l10-3v18" className="p-line" />
            <circle cx="-25" cy="49" r="4" className="p-fill" />
            <circle cx="-15" cy="46" r="4" className="p-fill" />
          </g>
        </>
      );
    case 'books':
      return (
        <g className="dot-prop from-right">
          {[
            { y: 112, w: 62, c: 'p-acc-fill' },
            { y: 90, w: 54, c: 'p-acc2-fill' },
            { y: 68, w: 58, c: 'p-fill' },
          ].map((b, i) => (
            <g key={i} className="p-book" style={{ animationDelay: `${i * 0.5}s` }}>
              <rect x={134 + (i % 2 ? 4 : 0)} y={b.y} width={b.w} height="21" rx="4" className="p-card strong" />
              <rect x={134 + (i % 2 ? 4 : 0)} y={b.y} width="11" height="21" rx="4" className={b.c} />
              <path d={`M${152 + (i % 2 ? 4 : 0)} ${b.y + 7}h${b.w - 28}M${152 + (i % 2 ? 4 : 0)} ${b.y + 14}h${b.w - 36}`} className="p-card-line" />
            </g>
          ))}
          <path d="M176 58v12l5-3 5 3V58z" className="p-acc-fill bookmark" />
        </g>
      );
    case 'laptop':
      return (
        <g className="dot-prop from-right">
          <path d="M104 92l8-48h76l8 48z" className="p-card strong" />
          <path d="M112 86l6-38h64l6 38z" className="p-screen" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x="124" y={56 + i * 7.5} width={[40, 28, 46, 22][i]} height="3.6" rx="1.8" className="p-code" style={{ animationDelay: `${i * 0.9}s` }} />
          ))}
          <path d="M92 92h116l5 13H87z" className="p-card" />
          <path d="M138 98h24" className="p-line thin" />
        </g>
      );
    case 'web':
      return (
        <>
          <g className="dot-prop from-right">
            <rect x="116" y="-14" width="80" height="58" rx="9" className="p-card" />
            <path d="M116 2h80" className="p-line thin" />
            <circle cx="125" cy="-6" r="2" className="p-acc-fill" /><circle cx="132" cy="-6" r="2" className="p-fill" /><circle cx="139" cy="-6" r="2" className="p-fill" />
            <circle cx="156" cy="23" r="16" className="p-line thin" fill="none" />
            <ellipse cx="156" cy="23" rx="7" ry="16" className="p-acc-line globe" fill="none" />
            <path d="M140 23h32M143 14h26M143 32h26" className="p-line thin" />
          </g>
          <g className="dot-prop from-left floaty">
            <rect x="-38" y="8" width="52" height="38" rx="7" className="p-card" />
            <rect x="-30" y="16" width="20" height="5" rx="2.5" className="p-acc-fill" />
            <path d="M-30 28h36M-30 36h24" className="p-line thin" />
          </g>
        </>
      );
    case 'brain':
      return (
        <g className="dot-prop from-top p-brain">
          <g transform="translate(0 -18)">
          <circle cx="80" cy="12" r="30" className="p-halo" />
          <path d="M80 -8c-9-8-24-2-23 10-9 3-9 16 0 20-2 11 12 17 20 9 3 3 8 3 11 0 8 8 22 2 20-9 9-4 9-17 0-20 1-12-14-18-23-10-1 0-3 0-5 0z" className="p-card" />
          <path d="M80-6v34M70 4c7 1 7 9 0 10M90 8c-7 1-7 9 0 10M70 20c6 0 8 5 4 8M90 22c-6 0-8 5-4 8" className="p-line thin" fill="none" />
          <g className="p-sparks"><path d="M44 -2l-8-4M44 14h-9M116 -2l8-4M116 14h9M80 -26v-8" className="p-acc-line" /></g>
          </g>
        </g>
      );
    case 'summary':
      return (
        <g className="dot-prop from-right">
          <rect x="130" y="12" width="60" height="78" rx="9" className="p-card" />
          <rect x="130" y="12" width="60" height="16" rx="9" className="p-acc-fill" />
          <path d="M141 20h22" className="p-card-line" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(0 ${i * 19})`}>
              <circle cx="143" cy="42" r="4.5" className="p-line thin" fill="none" />
              <rect x="153" y="39" width="28" height="6" rx="3" className="p-bar" style={{ animationDelay: `${i * 1.4}s` }} />
            </g>
          ))}
        </g>
      );
    case 'idea':
      return (
        <g className="dot-prop from-top p-bulb">
          <g transform="translate(0 -18)">
          <circle cx="80" cy="-6" r="30" className="p-halo" />
          <path d="M80 -34c-13 0-22 9-22 21 0 9 6 13 8 18h28c2-5 8-9 8-18 0-12-9-21-22-21z" className="p-bulb-glass" />
          <path d="M72 -10c3-6 13-6 16 0" className="p-line thin" fill="none" />
          <path d="M70 22h20M72 28h16M75 34h10" className="p-line thin" />
          <g className="rays"><path d="M80-50v-10M50-38l-8-7M110-38l8-7M40-14h-10M120-14h10" className="p-acc-line" /></g>
          </g>
        </g>
      );
    case 'rest':
      return (
        <g className="p-zzz">
          <path d="M150 -8a20 20 0 1 0 22 28 16 16 0 0 1-22-28z" className="p-fill moon" />
          <text x="126" y="22" className="p-text s1">z</text>
          <text x="140" y="4" className="p-text s2">z</text>
          <text x="156" y="-16" className="p-text s3">Z</text>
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
        g.style.transform = `translate(${(dx / d) * 5 * k}px, ${(dy / d) * 4 * k}px)`;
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
        {/* Cuerpo y cara inclinados un poco hacia un lado; los accesorios quedan rectos. */}
        <g className="dot-tilt" transform="rotate(-7 80 136)">
          <path className="dot-body" d="M88 6C102 6 114 25 130 60c14 30 28 46 28 62 0 14-14 18-34 18H38c-22 0-36-4-36-18 0-14 14-30 30-62C50 25 74 6 88 6z" />
          <path className="dot-shine" d="M70 26c-8 15-20 36-31 58" />
          <path className="dot-shine soft" d="M46 100c-3 6-4 11-4 16" />
          <g ref={eyes} className="dot-eyes">
            {closed ? (
              <>
                <path d="M43 92q14-13 28 0" className="dot-lid" />
                <path d="M89 92q14-13 28 0" className="dot-lid" />
              </>
            ) : (
              <g className="dot-blink">
                <ellipse cx="57" cy="90" rx="13.5" ry="17.5" className="dot-eye" />
                <ellipse cx="103" cy="90" rx="13.5" ry="17.5" className="dot-eye" />
                {/* Dos reflejos de luz por ojo (sin iris): uno grande arriba a la izquierda y uno pequeño abajo a la derecha. */}
                <circle cx="52.5" cy="83" r="5" className="dot-glint" />
                <circle cx="61" cy="97" r="2.4" className="dot-glint" />
                <circle cx="98.5" cy="83" r="5" className="dot-glint" />
                <circle cx="107" cy="97" r="2.4" className="dot-glint" />
              </g>
            )}
          </g>
        </g>
        <Props pose={pose} />
      </g>
    </svg>
  );
}
