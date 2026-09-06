"use client";

import { useMemo } from "react";

/**
 * The star field.
 *
 * Tiling a radial-gradient (the obvious approach) produces a visibly regular
 * lattice, so stars are placed individually from a *seeded* PRNG instead:
 * deterministic, so server and client render identically and nothing shifts
 * on re-render, but with no repeating structure.
 *
 * Sizes follow a steep power curve — overwhelmingly faint pinpricks, a
 * handful of bright ones — which is what makes a real field read as random
 * rather than as noise. A third of the stars are pulled toward a diagonal
 * band to suggest the galactic plane.
 */

const SEED = 0x5eed1e;
const W = 1600;
const H = 1200;
const COUNT = 620;

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Real star colours: mostly white, some blue-white, a few warm. */
const TINTS = [
  "#ffffff",
  "#ffffff",
  "#ffffff",
  "#dbe6ff",
  "#c4d6ff",
  "#ffeede",
  "#ffdfc4",
];

interface Star {
  x: number;
  y: number;
  r: number;
  o: number;
  fill: string;
}

function buildField(): Star[] {
  const rnd = mulberry32(SEED);
  const stars: Star[] = [];

  for (let i = 0; i < COUNT; i++) {
    let x = rnd() * W;
    let y = rnd() * H;

    // Pull a third of the field toward the galactic band running
    // bottom-left to top-right, so the plane reads as denser.
    if (rnd() < 0.34) {
      const bandY = H - (x / W) * H * 0.72 - H * 0.06;
      const spread = 150 + rnd() * 190;
      y = bandY + (rnd() - 0.5) * spread;
      x += (rnd() - 0.5) * 90;
    }

    // Steep curve: most stars tiny, a few genuinely large.
    const m = rnd();
    const r = 0.35 + Math.pow(m, 3.4) * 2.6;
    // Bigger stars are brighter, with jitter so size and brightness
    // aren't perfectly correlated.
    const o = Math.min(0.9, 0.2 + Math.pow(m, 1.7) * 0.75 + rnd() * 0.18);

    stars.push({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      r: Math.round(r * 100) / 100,
      o: Math.round(o * 100) / 100,
      fill: TINTS[Math.floor(rnd() * TINTS.length)],
    });
  }
  return stars;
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
          {/* the galactic plane: a soft brightening, not a hard edge */}
          <linearGradient id="band" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#8fa8d8" stopOpacity="0" />
            <stop offset="38%" stopColor="#a8bde6" stopOpacity="0.075" />
            <stop offset="52%" stopColor="#c2d2f2" stopOpacity="0.1" />
            <stop offset="66%" stopColor="#a8bde6" stopOpacity="0.06" />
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
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill={s.fill}
            opacity={s.o}
          />
        ))}
      </svg>
    </div>
  );
}
