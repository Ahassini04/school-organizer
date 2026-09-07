"use client";

import { useEffect, useRef } from "react";

/**
 * The star field.
 *
 * Canvas, not SVG. The previous version drew into a fixed 1600x1200 viewBox
 * and let `preserveAspectRatio: slice` scale it to fit, which meant every
 * star was blown up roughly 2x on a real display — soft blobs whose size
 * changed with the window. Here one canvas pixel is one device pixel, so a
 * faint star is a genuine pinprick at any size or zoom level.
 *
 * What makes these read as stars:
 *
 *  - **A steep magnitude curve.** Overwhelmingly faint points, a handful
 *    genuinely bright. Uniform sizes are what make a field look artificial.
 *  - **Colour by temperature**, following the stellar sequence: hot blue-white
 *    O/B, white A/F, the Sun's warm G, orange K/M — weighted to the common
 *    classes so the field stays near-white overall.
 *  - **Point spread on the bright ones only.** A halo belongs to a star bright
 *    enough to bloom in the eye. Putting one on every star is what produced
 *    the old haze.
 *  - **Density clustering** toward a galactic plane. The Milky Way is drawn
 *    with *more stars*, not with a blurred grey ellipse over the top — that
 *    smear was the single strangest thing about the old background.
 *
 * Motion is deliberately near-subliminal: a slow scintillation on the bright
 * stars, a drift of well under a pixel per second, and a meteor every twenty
 * seconds or so. A background that competes with the content is a bug.
 */

const SEED = 0x5eed1e;

/** One star per this many CSS px², clamped — density, not a fixed count. */
const AREA_PER_STAR = 2600;
const MIN_STARS = 220;
const MAX_STARS = 900;

/** px per second. A full field traverse takes about an hour. */
const DRIFT_X = 0.42;
const DRIFT_Y = 0.11;

const FPS = 30;
const TAU = Math.PI * 2;

const TINTS = [
  "#a9c0ff", // O/B — hot blue
  "#c8d8ff", // B/A
  "#e8efff", // A
  "#ffffff", // F
  "#ffffff",
  "#fff4e2", // G — Sun-like
  "#ffe6c0", // K — orange
  "#ffd0a0", // M — cool orange-red
];
const TINT_WEIGHTS = [0.04, 0.09, 0.15, 0.24, 0.19, 0.15, 0.09, 0.05];

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickTint(r: number): number {
  let acc = 0;
  for (let i = 0; i < TINT_WEIGHTS.length; i += 1) {
    acc += TINT_WEIGHTS[i];
    if (r <= acc) return i;
  }
  return 3;
}

interface Star {
  x: number;
  y: number;
  r: number;
  o: number;
  tint: number;
  /** Halo radius; 0 for the faint majority, which are bare points. */
  halo: number;
  /** Diffraction spike arm length; 0 for all but the brightest few. */
  spike: number;
  /** Scintillation depth, 0 = steady. */
  amp: number;
  speed: number;
  phase: number;
}

function buildField(w: number, h: number): Star[] {
  const rnd = mulberry32(SEED);
  const count = Math.max(
    MIN_STARS,
    Math.min(MAX_STARS, Math.round((w * h) / AREA_PER_STAR)),
  );
  const stars: Star[] = [];

  // The galactic plane, as a line across the field that stars crowd toward.
  const bandAngle = -0.42;
  const bandY = h * 0.62;

  for (let i = 0; i < count; i += 1) {
    let x = rnd() * w;
    let y = rnd() * h;

    const place = rnd();
    if (place < 0.34) {
      // Crowd the plane, with a soft gaussian-ish falloff either side.
      const spread = (rnd() + rnd() + rnd() - 1.5) * h * 0.16;
      y = bandY + Math.tan(bandAngle) * (x - w / 2) + spread;
    } else if (place < 0.46 && stars.length > 16) {
      const near = stars[Math.floor(rnd() * stars.length)];
      x = near.x + (rnd() - 0.5) * 110;
      y = near.y + (rnd() - 0.5) * 110;
    }

    // Steep magnitude curve — most stars sit near the floor.
    const m = Math.pow(rnd(), 3.4);

    stars.push({
      x,
      y,
      r: 0.32 + m * 1.35,
      o: Math.min(1, 0.3 + m * 0.62 + rnd() * 0.16),
      tint: pickTint(rnd()),
      halo: m > 0.34 ? (0.9 + m * 5.2) * (1.6 + rnd() * 0.8) : 0,
      spike: m > 0.94 ? 4 + m * 10 + rnd() * 4 : 0,
      amp: m > 0.28 && rnd() < 0.45 ? 0.2 + rnd() * 0.3 : 0,
      speed: TAU / (4 + rnd() * 9),
      phase: rnd() * TAU,
    });
  }
  return stars;
}

/**
 * One pre-rendered point spread per tint. Building a radial gradient per star
 * per frame is what makes a canvas star field expensive; blitting a sprite is
 * effectively free.
 */
function makeSprites(): HTMLCanvasElement[] {
  return TINTS.map((color) => {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, color);
    grad.addColorStop(0.08, `${color}b0`);
    grad.addColorStop(0.22, `${color}3d`);
    grad.addColorStop(0.48, `${color}12`);
    grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  });
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  ttl: number;
}

export function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const sprites = makeSprites();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let stars: Star[] = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let resizeTimer = 0;
    let last = 0;
    let meteor: Meteor | null = null;
    let nextMeteor = 9000 + Math.random() * 14000;
    const started = performance.now();

    function resize() {
      // Cap the ratio: past 2x the extra pixels cost real time and buy nothing
      // on a field of one-pixel points.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = buildField(w, h);
    }

    function drawStar(s: Star, dx: number, dy: number, alpha: number) {
      // Wrap with a margin so a star never pops in at the edge.
      const x = ((((s.x + dx) % (w + 60)) + w + 60) % (w + 60)) - 30;
      const y = ((((s.y + dy) % (h + 60)) + h + 60) % (h + 60)) - 30;

      if (s.halo > 0) {
        ctx!.globalAlpha = alpha * 0.5;
        ctx!.drawImage(sprites[s.tint], x - s.halo, y - s.halo, s.halo * 2, s.halo * 2);
      }

      if (s.spike > 0) {
        ctx!.globalAlpha = alpha * 0.18;
        ctx!.strokeStyle = TINTS[s.tint];
        ctx!.lineWidth = 0.7;
        ctx!.beginPath();
        ctx!.moveTo(x - s.spike, y);
        ctx!.lineTo(x + s.spike, y);
        ctx!.moveTo(x, y - s.spike);
        ctx!.lineTo(x, y + s.spike);
        ctx!.stroke();
      }

      ctx!.globalAlpha = alpha;
      ctx!.fillStyle = TINTS[s.tint];
      ctx!.beginPath();
      ctx!.arc(x, y, s.r, 0, TAU);
      ctx!.fill();
    }

    function drawMeteor(m: Meteor) {
      const tailX = m.x - m.vx * m.len;
      const tailY = m.y - m.vy * m.len;
      // Fade in over the first fifth of its life, out over the last half.
      const fade = Math.min(1, m.life / (m.ttl * 0.2)) * Math.max(0, 1 - m.life / m.ttl);
      const grad = ctx!.createLinearGradient(tailX, tailY, m.x, m.y);
      grad.addColorStop(0, "rgba(210,226,255,0)");
      grad.addColorStop(1, `rgba(226,238,255,${0.72 * fade})`);
      ctx!.globalAlpha = 1;
      ctx!.strokeStyle = grad;
      ctx!.lineWidth = 1.1;
      ctx!.lineCap = "round";
      ctx!.beginPath();
      ctx!.moveTo(tailX, tailY);
      ctx!.lineTo(m.x, m.y);
      ctx!.stroke();
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / FPS) return;
      const dt = last ? Math.min(now - last, 100) : 16;
      last = now;

      const t = (now - started) / 1000;
      ctx!.clearRect(0, 0, w, h);

      const dx = t * DRIFT_X;
      const dy = t * DRIFT_Y;

      for (const s of stars) {
        const alpha = s.amp
          ? s.o * (1 - s.amp * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase)))
          : s.o;
        drawStar(s, dx, dy, alpha);
      }

      if (meteor) {
        meteor.x += meteor.vx * dt;
        meteor.y += meteor.vy * dt;
        meteor.life += dt;
        drawMeteor(meteor);
        if (meteor.life > meteor.ttl) {
          meteor = null;
          nextMeteor = now + 11000 + Math.random() * 17000;
        }
      } else if (now > nextMeteor) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const speed = 0.5 + Math.random() * 0.35;
        const angle = (18 + Math.random() * 22) * (Math.PI / 180);
        meteor = {
          x:
            dir > 0 ? w * (0.05 + Math.random() * 0.4) : w * (0.55 + Math.random() * 0.4),
          y: h * (0.02 + Math.random() * 0.35),
          vx: Math.cos(angle) * speed * dir,
          vy: Math.sin(angle) * speed,
          len: 120 + Math.random() * 90,
          life: 0,
          ttl: 700 + Math.random() * 400,
        };
      }

      ctx!.globalAlpha = 1;
    }

    function still() {
      ctx!.clearRect(0, 0, w, h);
      for (const s of stars) drawStar(s, 0, 0, s.o);
      ctx!.globalAlpha = 1;
    }

    function onResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
        if (reduced) still();
      }, 150);
    }

    // A backgrounded tab shouldn't burn a phone battery painting stars nobody
    // is looking at.
    function onVisibility() {
      if (reduced) return;
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    }

    resize();
    if (reduced) still();
    else raf = requestAnimationFrame(frame);

    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <div className="sky" aria-hidden="true">
      <canvas ref={ref} className="sky-canvas" />
      <div className="sky-scrim" />
    </div>
  );
}
