"use client";

import { useEffect, useRef } from "react";

/**
 * The star field.
 *
 * Built on the standard layered-parallax starscape technique: rather than one
 * flat scatter, stars are split into discrete depth layers, and each layer has
 * its own count, size, brightness and speed. Far layers are many, tiny, dim and
 * nearly still; near layers are few, large, bright and visibly moving. That
 * separation is what reads as depth — it is the shared idea behind the classic
 * CSS parallax-starfield pens (three box-shadow layers at 1/2/3px with
 * different durations) and the HTML5 canvas starscape gists (350 stars at
 * speed 0.025, 100 at 0.1, 50 at 0.2).
 *
 * Canvas rather than CSS box-shadows, because the CSS version needs a
 * pre-generated list of hundreds of shadow coordinates, can't vary colour per
 * star, and repaints the whole layer on every frame. Here one canvas pixel is
 * one device pixel, so a faint star is a true pinprick at any zoom.
 *
 * On top of the technique:
 *
 *  - **Colour by temperature**, following the stellar sequence — hot blue-white
 *    O/B, white A/F, the Sun's warm G, orange K/M — weighted to the common
 *    classes so the field reads near-white overall.
 *  - **A soft halo on the brighter layers.** That bloom is what separates a star
 *    from a dot. Deliberately no diffraction spikes: the four-point cross is an
 *    artefact of a telescope's mirror vanes, not something the eye sees looking
 *    up, and it read as a strange cross rather than as a star.
 *  - **Nebulosity** as a few very low-alpha coloured clouds along the galactic
 *    plane, drawn at quarter resolution so they are soft by construction.
 *  - **Density clustering** toward that same plane, so the Milky Way is made of
 *    stars rather than of grey blur.
 *  - **Pointer parallax.** The near layer leans a few pixels against the
 *    cursor, which is what makes the depth legible while the page is still.
 */

const SEED = 0x5eed1e;

interface LayerSpec {
  /** One star per this many CSS px². */
  area: number;
  rMin: number;
  rMax: number;
  oMin: number;
  oMax: number;
  /** px per second. */
  speed: number;
  /** Pointer-parallax travel in px. */
  lean: number;
  /** Halo radius as a multiple of the core; 0 leaves the star a bare point. */
  halo: number;
  /** Halo opacity — the near layer blooms harder than the mid layer. */
  bloom: number;
  twinkle: number;
}

const LAYERS: LayerSpec[] = [
  // far: many, tiny, dim, nearly still — the texture of the field
  {
    area: 1700,
    rMin: 0.32,
    rMax: 0.7,
    oMin: 0.3,
    oMax: 0.64,
    speed: 0.05,
    lean: 2,
    halo: 0,
    bloom: 0,
    twinkle: 0,
  },
  // mid: the working layer, where most of the visible sparkle lives
  {
    area: 3600,
    rMin: 0.55,
    rMax: 1.15,
    oMin: 0.5,
    oMax: 0.9,
    speed: 0.16,
    lean: 6,
    halo: 2.8,
    bloom: 0.3,
    twinkle: 0.32,
  },
  // near: few, large, bright, visibly moving
  {
    area: 13000,
    rMin: 1,
    rMax: 2.2,
    oMin: 0.8,
    oMax: 1,
    speed: 0.4,
    lean: 14,
    halo: 5.4,
    bloom: 0.5,
    twinkle: 0.45,
  },
];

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

/** Very low-alpha clouds, tinted so the plane has colour rather than grey. */
const NEBULAE = [
  { x: 0.18, y: 0.74, r: 0.46, color: "#2f4a92" },
  { x: 0.44, y: 0.58, r: 0.38, color: "#3a3070" },
  { x: 0.72, y: 0.4, r: 0.42, color: "#1f4a63" },
  { x: 0.9, y: 0.2, r: 0.3, color: "#33306b" },
];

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
  halo: number;
  amp: number;
  speed: number;
  phase: number;
}

/** Stars for one depth layer, crowded toward the galactic plane. */
function buildLayer(spec: LayerSpec, w: number, h: number, rnd: () => number): Star[] {
  const count = Math.max(12, Math.min(700, Math.round((w * h) / spec.area)));
  const stars: Star[] = [];
  const bandY = h * 0.66;
  const slope = -0.44;

  for (let i = 0; i < count; i += 1) {
    let x = rnd() * w;
    let y = rnd() * h;

    const place = rnd();
    if (place < 0.36) {
      const spread = (rnd() + rnd() + rnd() - 1.5) * h * 0.17;
      y = bandY + slope * (x - w / 2) + spread;
    } else if (place < 0.48 && stars.length > 16) {
      const near = stars[Math.floor(rnd() * stars.length)];
      x = near.x + (rnd() - 0.5) * 120;
      y = near.y + (rnd() - 0.5) * 120;
    }

    // Steep magnitude curve within the layer, so even the far field has
    // structure rather than one uniform brightness.
    const m = Math.pow(rnd(), 2.4);
    const r = spec.rMin + m * (spec.rMax - spec.rMin);

    stars.push({
      x,
      y,
      r,
      o: spec.oMin + m * (spec.oMax - spec.oMin) + rnd() * 0.08,
      tint: pickTint(rnd()),
      halo: spec.halo ? r * spec.halo * (0.8 + rnd() * 0.5) : 0,
      amp: spec.twinkle && rnd() < 0.5 ? spec.twinkle * (0.5 + rnd() * 0.5) : 0,
      speed: TAU / (4 + rnd() * 9),
      phase: rnd() * TAU,
    });
  }
  return stars;
}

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
    grad.addColorStop(0.08, `${color}a8`);
    grad.addColorStop(0.24, `${color}38`);
    grad.addColorStop(0.5, `${color}10`);
    grad.addColorStop(1, `${color}00`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  });
}

/**
 * The clouds, rendered once at quarter scale. Drawing them small and letting
 * the browser scale them up is what keeps them soft — the previous version
 * used a 46px Gaussian blur on a hard ellipse, which read as a smudge.
 */
function makeNebula(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const scale = 0.25;
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext("2d")!;
  const rnd = mulberry32(SEED ^ 0x9e37);

  for (const n of NEBULAE) {
    // Three offset blobs per cloud, so no edge reads as a circle.
    for (let i = 0; i < 3; i += 1) {
      const cx = (n.x + (rnd() - 0.5) * 0.12) * c.width;
      const cy = (n.y + (rnd() - 0.5) * 0.1) * c.height;
      const rad = n.r * (0.6 + rnd() * 0.6) * Math.max(c.width, c.height) * 0.5;
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, `${n.color}3a`);
      grad.addColorStop(0.45, `${n.color}14`);
      grad.addColorStop(1, `${n.color}00`);
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);
    }
  }
  return c;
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

    let layers: Star[][] = [];
    let nebula: HTMLCanvasElement | null = null;
    let w = 0;
    let h = 0;
    let raf = 0;
    let resizeTimer = 0;
    let last = 0;
    let meteor: Meteor | null = null;
    let nextMeteor = 8000 + Math.random() * 14000;
    const started = performance.now();

    // Pointer parallax, eased toward the target so it never snaps.
    let px = 0;
    let py = 0;
    let tx = 0;
    let ty = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rnd = mulberry32(SEED);
      layers = LAYERS.map((spec) => buildLayer(spec, w, h, rnd));
      nebula = makeNebula(w, h);
    }

    function drawStar(s: Star, dx: number, dy: number, alpha: number, haloAlpha: number) {
      const pad = 40;
      const x = ((((s.x + dx) % (w + pad)) + w + pad) % (w + pad)) - pad / 2;
      const y = ((((s.y + dy) % (h + pad)) + h + pad) % (h + pad)) - pad / 2;

      if (s.halo > 0) {
        ctx!.globalAlpha = alpha * haloAlpha;
        ctx!.drawImage(sprites[s.tint], x - s.halo, y - s.halo, s.halo * 2, s.halo * 2);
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

    function paint(t: number, animate: boolean) {
      ctx!.clearRect(0, 0, w, h);

      if (nebula) {
        ctx!.globalAlpha = 0.3;
        ctx!.drawImage(nebula, px * 0.4, py * 0.4, w, h);
      }

      layers.forEach((stars, i) => {
        const spec = LAYERS[i];
        const dx = animate ? t * spec.speed + px * (spec.lean / 14) : 0;
        const dy = animate ? t * spec.speed * 0.26 + py * (spec.lean / 14) : 0;
        for (const s of stars) {
          const alpha =
            animate && s.amp
              ? s.o * (1 - s.amp * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase)))
              : s.o;
          drawStar(s, dx, dy, alpha, spec.bloom);
        }
      });
      ctx!.globalAlpha = 1;
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / FPS) return;
      const dt = last ? Math.min(now - last, 100) : 16;
      last = now;

      px += (tx - px) * 0.06;
      py += (ty - py) * 0.06;

      paint((now - started) / 1000, true);

      if (meteor) {
        meteor.x += meteor.vx * dt;
        meteor.y += meteor.vy * dt;
        meteor.life += dt;
        drawMeteor(meteor);
        if (meteor.life > meteor.ttl) {
          meteor = null;
          nextMeteor = now + 10000 + Math.random() * 16000;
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

    function onPointer(e: PointerEvent) {
      tx = (e.clientX / w - 0.5) * 2;
      ty = (e.clientY / h - 0.5) * 2;
      tx *= 14;
      ty *= 14;
    }

    function onResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resize();
        if (reduced) paint(0, false);
      }, 150);
    }

    // A backgrounded tab shouldn't burn battery painting stars nobody sees.
    function onVisibility() {
      if (reduced) return;
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    }

    resize();
    if (reduced) {
      paint(0, false);
    } else {
      raf = requestAnimationFrame(frame);
      window.addEventListener("pointermove", onPointer, { passive: true });
    }
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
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
