// Procedural cortex: a closed curve per hemisphere keeps growing inside the skull, so it has to fold
// (differential line growth). Units: 1 = half the brain width; y down, front of the head at the top.
import { rng } from './lib.js';

export const RY = 1.24;
const FISSURE = 0.05;
const egg = y => { const v = y / RY; return 1 + 0.06 * v - 0.05 * v * v; };   // a little wider towards the back

/** Right hemisphere (x > 0) as a list of [x, y]. */
export function hemisphere(seed = 1, { steps = 1300, nodes = 820, r = 0.085, align = 0.42, push = 0.0011, rate = 0.0035, wander = 0.00004 } = {}) {
  const R = rng(seed), LMAX = 0.021;
  // folds are shallow in places and deep in others; a smooth flow keeps them from standing in radial rows
  const ph = Array.from({ length: 8 }, () => R() * Math.PI * 2);
  const depth = (x, y) => { const a = Math.atan2(y, x); return 0.30 + 0.09 * Math.sin(3 * a + ph[0]) + 0.08 * Math.sin(7 * a + ph[1]) + 0.05 * Math.sin(12 * a + ph[2]); };
  const flow = (x, y) => [Math.sin(5.1 * y + ph[3]) + Math.sin(3.3 * x - 6.2 * y + ph[4]), Math.sin(5.7 * x + ph[5]) + Math.sin(4.1 * y + 5.3 * x + ph[6])];
  let P = [];
  const n0 = 300;                                       // start on a smooth curve just inside the skull
  for (let i = 0; i < n0; i++) {
    const t = i / n0;
    if (t < 0.6) { const a = -Math.PI / 2 + 0.07 + t / 0.6 * (Math.PI - 0.14); P.push([Math.max(0.08, Math.cos(a) * 0.93 * egg(Math.sin(a) * RY)), Math.sin(a) * RY * 0.93]); }
    else { const u = (t - 0.6) / 0.4; P.push([0.07, RY * 0.91 * (1 - 2 * u)]); }
  }
  P = P.map(p => [p[0] + (R() - 0.5) * 0.02, p[1] + (R() - 0.5) * 0.02]);
  for (let s = 0; s < steps; s++) {
    const N = P.length, H = new Map(), at = i => P[(i + N) % N];
    P.forEach((p, i) => { const k = (Math.floor(p[0] / r) + 50) * 1000 + Math.floor(p[1] / r) + 500; H.has(k) ? H.get(k).push(i) : H.set(k, [i]); });
    const next = P.map((p, i) => {
      const a = at(i - 1), b = at(i + 1);
      let fx = ((a[0] + b[0]) / 2 - p[0]) * align, fy = ((a[1] + b[1]) / 2 - p[1]) * align;
      const cx = Math.floor(p[0] / r), cy = Math.floor(p[1] / r);
      for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) for (const j of H.get((cx + gx + 50) * 1000 + cy + gy + 500) || []) {
        if (j === i) continue;
        const dx = p[0] - P[j][0], dy = p[1] - P[j][1], d = Math.hypot(dx, dy) || 1e-6; if (d > r) continue;
        const f = (1 - d / r) * push; fx += dx / d * f; fy += dy / d * f;
      }
      const e = Math.hypot(p[0] / egg(p[1]), p[1] / RY);
      if (e > 0.96) { const k = (e - 0.96) * 0.5; fx -= p[0] * k; fy -= p[1] * k; }                                   // skull
      if (p[0] < FISSURE) fx += (FISSURE - p[0]) * 0.5;                                                              // midline
      const lim = 1 - depth(p[0], p[1]);
      if (e < lim && p[0] > 0.17) { const k = Math.min(0.006, (lim - e) * 0.08) / (e || 1); fx += p[0] * k; fy += p[1] * k; } // deep white matter stays clear
      if (p[0] <= 0.24 && Math.abs(p[1]) < 0.62) fx -= Math.min(0.0012, Math.max(0, p[0] - FISSURE - 0.01) * 0.04);  // calm medial wall
      if (p[0] > 0.17) { const w = flow(p[0], p[1]); fx += w[0] * wander; fy += w[1] * wander; }
      const m = Math.hypot(fx, fy), c = m > 0.006 ? 0.006 / m : 1;
      return [p[0] + fx * c, p[1] + fy * c];
    });
    P = [];
    for (let i = 0; i < N; i++) {
      const p = next[i], q = next[(i + 1) % N]; P.push(p);
      const lateral = p[0] > 0.15 || Math.abs(p[1]) > 0.8;
      if (P.length + N - i < nodes && (Math.hypot(p[0] - q[0], p[1] - q[1]) > LMAX || (lateral && R() < rate * (0.4 + 1.2 * Math.abs(Math.sin(4 * p[1] + ph[7])))))) P.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    }
  }
  return P;
}

/** Closed smooth path through points (midpoint quadratics). */
export function smooth(P, f = p => p) {
  const Q = P.map(f), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = Q.length;
  const s = m(Q[n - 1], Q[0]); let d = `M${s[0].toFixed(2)} ${s[1].toFixed(2)}`;
  for (let i = 0; i < n; i++) { const e = m(Q[i], Q[(i + 1) % n]); d += `Q${Q[i][0].toFixed(2)} ${Q[i][1].toFixed(2)} ${e[0].toFixed(2)} ${e[1].toFixed(2)}`; }
  return d + 'Z';
}
