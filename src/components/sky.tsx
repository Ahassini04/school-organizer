"use client";

import { useMemo } from "react";

/**
 * The star field.
 *
 * Tiling a radial-gradient (the obvious approach) produces a visible lattice,
 * so every star is placed individually from a *seeded* PRNG — deterministic,
 * so server and client agree and nothing reshuffles on re-render.
 *
 * What makes these read as stars rather than dots:
 *
 *  - **Point spread.** A real star is a bright core with a soft falloff, not a
 *    hard-edged disc. Each one is a radial-gradient halo with a small solid
 *    core inside it.
 *  - **Colour by temperature.** Tints follow the actual stellar sequence, from
 *    hot blue-white O/B through white A/F and the Sun's warm G to orange K/M.
 *  - **Diffraction spikes.** The four-point cross on bright stars is an optical
 *    artefact of a telescope's secondary-mirror vanes — it is also the single
 *    strongest visual cue for "star", so only the brightest few percent get it.
 *  - **A steep magnitude curve.** Overwhelmingly faint pinpricks, a handful
 *    genuinely bright. Uniform sizes are what make a field look artificial.
 *  - **Clustering.** Perfectly even scatter reads as machine-made, so a share
 *    of stars are drawn near an existing one, and a third toward the galactic
 *    plane.
 */

const SEED = 0x5eed1e;
const W = 1600;
const H = 1200;
const COUNT = 540;

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stellar colour sequence, hot to cool, weighted toward the common classes. */
const TINTS = [
  "#a9c0ff", // O/B — hot blue
  "#c8d8ff", // B/A
  "#e8efff", // A
  "#ffffff", // F
  "#ffffff",
  "#fff6e8", // G — Sun-like
  "#ffe9c9", // K — orange
  "#ffd3a3", // M — cool orange-red
];
const TINT_WEIGHTS = [0.04, 0.1, 0.16, 0.24, 0.18, 0.14, 0.09, 0.05];

function pickTint(r: number): number {
  let acc = 0;
  for (let i = 0; i < TINT_WEIGHTS.length; i++) {
    acc += TINT_WEIGHTS[i];
    if (r <= acc) return i;
  }
  return 3;
}

interface Star {
  x: number;
  y: number;
  core: number;
  halo: number;
  o: number;
  tint: number;
  spike: number; // 0 = none, otherwise spike arm length
  twinkle: number; // seconds, 0 = steady
}

function buildField(): Star[] {
  const rnd = mulberry32(SEED);
  const stars: Star[] = [];

  for (let i = 0; i < COUNT; i++) {
    let x = rnd() * W;
    let y = rnd() * H;

    const placement = rnd();
    if (placement < 0.32) {
      // toward the galactic plane, running bottom-left to top-right
      const bandY = H - (x / W) * H * 0.72 - H * 0.06;
      y = bandY + (rnd() - 0.5) * (150 + rnd() * 200);
      x += (rnd() - 0.5) * 90;
    } else if (placement < 0.46 && stars.length > 12) {
      // loose clustering: sit near an existing star
      const near = stars[Math.floor(rnd() * stars.length)];
      x = near.x + (rnd() - 0.5) * 130;
      y = near.y + (rnd() - 0.5) * 130;
    }

    // Steep magnitude curve: most faint, a few bright.
    const m = Math.pow(rnd(), 3.2);
    const core = 0.28 + m * 1.5;
    const halo = core * (2.6 + m * 4.2);
    const o = Math.min(0.95, 0.26 + m * 0.7 + rnd() * 0.14);

    stars.push({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      core: Math.round(core * 100) / 100,
      halo: Math.round(halo * 100) / 100,
      o: Math.round(o * 100) / 100,
      tint: pickTint(rnd()),
      // only the brightest handful carry spikes
      spike: m > 0.62 ? Math.round(halo * (2.1 + rnd() * 1.5) * 10) / 10 : 0,
      // and fewer still visibly scintillate
      twinkle: m > 0.5 && rnd() < 0.4 ? Math.round((5 + rnd() * 9) * 10) / 10 : 0,
    });
  }
  return stars;
}

/** A four-point diffraction cross, drawn as thin tapered arms. */
function spikePath(len: number, core: number): string {
  const w = Math.max(core * 0.42, 0.24);
  return [
    `M 0 ${-len}`,
    `Q ${w} ${-w * 2} ${w} 0`,
    `Q ${w} ${w * 2} 0 ${len}`,
    `Q ${-w} ${w * 2} ${-w} 0`,
    `Q ${-w} ${-w * 2} 0 ${-len}`,
    "Z",
    `M ${-len} 0`,
    `Q ${-w * 2} ${-w} 0 ${-w}`,
    `Q ${w * 2} ${-w} ${len} 0`,
    `Q ${w * 2} ${w} 0 ${w}`,
    `Q ${-w * 2} ${w} ${-len} 0`,
    "Z",
  ].join(" ");
}

export function Sky() {
  const stars = useMemo(() => buildField(), []);

  return (
    <div className="sky" aria-hidden="true">
      <svg
        className="sky-svg"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        role="presentation"
      >
        <defs>
          {/* one point-spread gradient per stellar tint */}
          {TINTS.map((c, i) => (
            <radialGradient key={i} id={`psf${i}`}>
              <stop offset="0%" stopColor={c} stopOpacity="0.95" />
              <stop offset="18%" stopColor={c} stopOpacity="0.42" />
              <stop offset="42%" stopColor={c} stopOpacity="0.12" />
              <stop offset="72%" stopColor={c} stopOpacity="0.03" />
              <stop offset="100%" stopColor={c} stopOpacity="0" />
            </radialGradient>
          ))}
          <linearGradient id="band" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#8fa8d8" stopOpacity="0" />
            <stop offset="38%" stopColor="#a8bde6" stopOpacity="0.08" />
            <stop offset="52%" stopColor="#c6d4f4" stopOpacity="0.11" />
            <stop offset="66%" stopColor="#a8bde6" stopOpacity="0.065" />
            <stop offset="100%" stopColor="#8fa8d8" stopOpacity="0" />
          </linearGradient>
          <filter id="soften" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="46" />
          </filter>
        </defs>

        <ellipse
          cx={W * 0.5}
          cy={H * 0.55}
          rx={W * 0.78}
          ry={H * 0.2}
          fill="url(#band)"
          filter="url(#soften)"
          transform={`rotate(-33 ${W * 0.5} ${H * 0.55})`}
        />

        {stars.map((s, i) => (
          // The animation drives opacity, so the star's own brightness lives on
          // an inner group — SVG group opacities multiply, which keeps a faint
          // star faint while it scintillates.
          <g
            key={i}
            transform={`translate(${s.x} ${s.y})`}
            className={s.twinkle ? "twinkle" : undefined}
            style={
              s.twinkle
                ? {
                    animationDuration: `${s.twinkle}s`,
                    animationDelay: `${(i % 17) * 0.41}s`,
                  }
                : undefined
            }
          >
            <g opacity={s.o}>
              {s.spike > 0 && (
                <path
                  d={spikePath(s.spike, s.core)}
                  fill={TINTS[s.tint]}
                  opacity={0.3}
                />
              )}
              <circle r={s.halo} fill={`url(#psf${s.tint})`} />
              <circle r={s.core} fill={TINTS[s.tint]} />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
