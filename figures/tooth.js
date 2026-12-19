// Procedural maxillary central incisor (millimetres). y: up (incisal edge at top), x: mesio-distal, z: labial (+).
import { THREE, paramGeometry, rng } from './lib.js';

export const APEX = -13, TOP = 10.6;
const sm = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const spow = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);

/** cemento-enamel junction height around the tooth: higher on proximal surfaces */
export const cej = th => 2.6 * Math.pow(Math.abs(Math.cos(th)), 1.6);

/** half-widths (a: mesio-distal, bl: labial, bg: lingual), centre offsets and superellipse exponent at height y */
export function profile(y) {
  if (y <= 0) {
    const u = (y - APEX) / -APEX;                       // 0 apex .. 1 cervix
    const s = Math.pow(Math.max(0, 1 - Math.pow(1 - u, 1.8)), 0.62);
    const a = 2.9 * s;
    return { a, aM: a, aD: a, bl: 3.12 * s, bg: 3.1 * s, cx: 0.55 * Math.pow(1 - u, 2.2), cz: -0.15 * (1 - u), n: 2.3 };
  }
  const v = Math.min(1, y / TOP);
  const round = (start, depth) => v > start ? (1 - depth) + depth * Math.sqrt(Math.max(0, 1 - Math.pow((v - start) / (1 - start), 2))) : 1;
  // the crown flares from a narrow neck towards the contact areas, then rounds into the incisal angles
  const a = 2.9 + 1.42 * Math.pow(Math.sin(Math.min(v / 0.76, 1) * Math.PI / 2), 1.3);
  const bl = 0.32 + 2.8 * Math.pow(Math.max(0, 1 - Math.pow(v, 1.7)), 0.85);
  const cing = 1 + 0.12 * Math.exp(-Math.pow((v - 0.18) / 0.12, 2));
  const bg = 0.32 + 2.78 * Math.pow(1 - v, 1.3) * cing;
  return { a, aM: a * round(0.84, 0.13), aD: a * round(0.7, 0.3), bl, bg, cx: 0, cz: 0.35 * v * v, n: 2.3 + 1.1 * sm(0.15, 0.9, v) };
}

export function surf(y, th) {
  const p = profile(y);
  const c = Math.cos(th), s = Math.sin(th);
  const e = 2 / p.n;
  const x = (c >= 0 ? p.aD : p.aM) * spow(c, e) + p.cx;
  const z = (s >= 0 ? p.bl : p.bg) * spow(s, e) + p.cz;
  return [x, y, z];
}

/**
 * Build a band of the tooth between y0(th) and y1(th).
 * opts.noise: radial jitter (mm) for scan-like surfaces; opts.inflate: offset along the section normal.
 */
export function toothBand(y0, y1, { nu = 128, nv = 140, noise = 0, inflate = 0, seed = 3, closeTop = false } = {}) {
  const R = rng(seed);
  const jitter = noise ? Array.from({ length: (nu + 1) * (nv + 1) }, () => (R() - 0.5) * 2 * noise) : null;
  let k = 0;
  const g = paramGeometry((u, v) => {
    const th = u * Math.PI * 2;
    const ya = typeof y0 === 'function' ? y0(th) : y0, yb = typeof y1 === 'function' ? y1(th) : y1;
    // ease the parameter towards the ends so apex and incisal edge get dense rings
    const t = 0.5 - 0.5 * Math.cos(v * Math.PI);
    const y = ya + (yb - ya) * t;
    let [x, yy, z] = surf(y, th);
    const d = inflate + (jitter ? jitter[k++ % jitter.length] : 0);
    if (d) {
      const p = profile(y); const cx = p.cx, cz = p.cz;
      const r = Math.hypot(x - cx, z - cz) || 1;
      x += (x - cx) / r * d; z += (z - cz) / r * d;
    }
    if (closeTop && v === 1) { z = profile(y).cz; }
    return [x, yy, z];
  }, nu, nv);
  return g;
}

export const fullTooth = o => toothBand(APEX, TOP, { closeTop: true, ...o });

/** Vertex colours: enamel above the CEJ blending into warmer root dentin/cementum below. */
export function enamelColors(g, enamel = [0.955, 0.93, 0.87], rootC = [0.89, 0.83, 0.68], blend = 0.7) {
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const th = Math.atan2(z, x);
    const t = Math.min(1, Math.max(0, (y - cej(th) + blend) / (2 * blend)));
    const s = t * t * (3 - 2 * t);
    col.push(...[0, 1, 2].map(k => rootC[k] + (enamel[k] - rootC[k]) * s));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/**
 * CBCT-style surface: stacked voxel slices (staircase terraces), slightly inflated and blunted.
 * yTop may be a number or a function of angle (to stop below the crown for the hybrid root).
 */
export function voxelTooth({ slice = 0.85, yTop = TOP, nu = 56, inflate = 0.22, blunt = 0.6 } = {}) {
  const pos = [];
  const ring = (y, yProf) => Array.from({ length: nu }, (_, i) => {
    const th = i / nu * Math.PI * 2;
    let [x, , z] = surf(Math.min(yProf, TOP - blunt), th);
    const p = profile(Math.min(yProf, TOP - blunt));
    const r = Math.hypot(x - p.cx, z - p.cz) || 1;
    x += (x - p.cx) / r * inflate; z += (z - p.cz) / r * inflate;
    return [x, y, z];
  });
  const quad = (a, b, c, d) => pos.push(...a, ...c, ...b, ...b, ...c, ...d);
  const top = typeof yTop === 'function' ? 0 : yTop;
  const nS = Math.ceil((top - APEX) / slice);
  let prevTop = null;
  for (let k = 0; k < nS; k++) {
    const y0 = APEX + k * slice, y1 = Math.min(top, y0 + slice), ym = Math.min((y0 + y1) / 2 + slice * 0.25, top);
    const lo = ring(y0, ym), hi = ring(y1, ym);
    for (let i = 0; i < nu; i++) { const j = (i + 1) % nu; quad(lo[i], lo[j], hi[i], hi[j]); }
    // horizontal ledge between consecutive slices
    if (prevTop) for (let i = 0; i < nu; i++) { const j = (i + 1) % nu; quad(prevTop[i], prevTop[j], lo[i], lo[j]); }
    prevTop = hi;
  }
  // cap
  const cx = profile(top - blunt).cx, cz = profile(top - blunt).cz;
  for (let i = 0; i < nu; i++) { const j = (i + 1) % nu; pos.push(...prevTop[i], cx, top, cz, ...prevTop[j]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
export const crown = o => toothBand(th => cej(th), TOP, { nv: 90, closeTop: true, ...o });
export const root = (gap = 0, o = {}) => toothBand(APEX, th => cej(th) - gap, { nv: 90, ...o });

/** Front (mesio-distal) outline polygon of the tooth in the x–y plane, for the SDF slice. */
export function frontOutline(n = 220) {
  const right = [], left = [];
  for (let i = 0; i <= n; i++) {
    const y = APEX + (TOP - APEX) * (0.5 - 0.5 * Math.cos(i / n * Math.PI));
    const p = profile(y);
    right.push([p.aD + p.cx, y]); left.push([-p.aM + p.cx, y]);
  }
  return [...right, ...left.reverse()];
}

/** Faceted, slightly blobby version for low-resolution CBCT surfaces. */
export function faceted(g) {
  const ng = g.toNonIndexed(); ng.computeVertexNormals(); return ng;
}

export { THREE };
