// Procedural dental arches (mm). Each tooth: y up = occlusal, x = mesio-distal (tangent), z = labial/buccal (outward).
import { THREE, paramGeometry } from './lib.js';
import * as T from './tooth.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UPPER = [
  { w: 8.6, d: 7.0, hc: 10.5, lr: 13, kind: 'inc' },
  { w: 6.6, d: 6.2, hc: 9.0, lr: 12, kind: 'inc' },
  { w: 7.6, d: 8.0, hc: 10.0, lr: 16, kind: 'can' },
  { w: 7.0, d: 9.0, hc: 8.2, lr: 13, kind: 'pm' },
  { w: 6.6, d: 9.0, hc: 7.8, lr: 13, kind: 'pm' },
  { w: 10.2, d: 11.0, hc: 7.3, lr: 12, kind: 'm' },
  { w: 9.2, d: 10.6, hc: 6.8, lr: 11, kind: 'm' },
];
const LOWER = [
  { w: 5.4, d: 5.8, hc: 9.0, lr: 12.5, kind: 'inc' },
  { w: 5.9, d: 6.1, hc: 9.4, lr: 14, kind: 'inc' },
  { w: 6.9, d: 7.6, hc: 10.5, lr: 15.5, kind: 'can' },
  { w: 7.0, d: 7.7, hc: 8.0, lr: 14, kind: 'pm' },
  { w: 7.1, d: 8.1, hc: 7.8, lr: 14, kind: 'pm' },
  { w: 11.0, d: 10.4, hc: 7.4, lr: 13, kind: 'm' },
  { w: 10.4, d: 10.0, hc: 6.9, lr: 13, kind: 'm' },
];

const sm = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const spow = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);

/** anterior tooth from the incisor template; `point` sharpens the incisal edge into a canine cusp */
function anterior(t, { crownOnly = false, rootOnly = false, inflate = 0, nu = 40, nv = 44 } = {}) {
  const sx = t.w / 8.7, sz = t.d / 7.0, sc = t.hc / T.TOP, sr = t.lr / -T.APEX;
  const pointy = t.kind === 'can';
  const f = (u, v) => {
    const th = u * Math.PI * 2;
    const y0 = rootOnly || !crownOnly ? T.APEX : T.cej(th);
    const y1 = rootOnly ? T.cej(th) : T.TOP;
    const tt = 0.5 - 0.5 * Math.cos(v * Math.PI);
    const y = y0 + (y1 - y0) * tt;
    let [x, yy, z] = T.surf(y, th);
    if (pointy && y > 0) {
      const k = sm(0.35, 1, y / T.TOP);
      x *= 1 - 0.78 * Math.pow(k, 1.4);
      const p = T.profile(y); z = p.cz + (z - p.cz) * (1 + 1.6 * k * (1 - k) + 0.9 * k);
    }
    if (v === 1 && !rootOnly) z = T.profile(y).cz;
    if (inflate) { const p = T.profile(y), r = Math.hypot(x - p.cx, z - p.cz) || 1; x += (x - p.cx) / r * inflate; z += (z - p.cz) / r * inflate; }
    return [x * sx, (yy > 0 ? yy * sc : yy * sr), z * sz];
  };
  return paramGeometry(f, nu, nv);
}

/** premolar / molar: lofted sides + cusped occlusal table */
function posterior(t, { crownOnly = false, rootOnly = false, inflate = 0, nu = 40, nv = 46 } = {}) {
  const cusps = t.kind === 'm'
    ? [[0.62, Math.PI * 0.27, 1], [0.62, Math.PI * 0.73, 1], [0.6, -Math.PI * 0.27, 0.9], [0.6, -Math.PI * 0.73, 0.95]]
    : [[0.52, Math.PI / 2, 1.05], [0.5, -Math.PI / 2, 0.85]];
  const a0 = t.w / 2, b0 = t.d / 2, rim = t.hc * 0.72;
  const side = (y, th) => {                         // half-widths of the cross-section at height y
    let s;
    if (y <= 0) { const u = (y + t.lr) / t.lr; s = 0.74 * Math.pow(Math.max(0, 1 - Math.pow(1 - u, 1.8)), 0.6); }
    else { const v = y / rim; s = 0.74 + 0.26 * Math.sin(Math.min(v / 0.55, 1) * Math.PI / 2) - 0.05 * sm(0.55, 1, v); }
    const n = 2.6;
    return [a0 * s * spow(Math.cos(th), 2 / n), b0 * s * spow(Math.sin(th), 2 / n)];
  };
  const occl = (rho, th) => {
    let h = rim + t.hc * 0.16 * Math.sqrt(Math.max(0, 1 - rho * rho)) - t.hc * 0.12 * Math.exp(-rho * rho / 0.08);
    for (const [cr, ct, ch] of cusps) {
      const px = rho * Math.cos(th) - cr * Math.cos(ct), pz = rho * Math.sin(th) - cr * Math.sin(ct);
      h += ch * t.hc * 0.2 * Math.exp(-(px * px + pz * pz) / 0.09);
    }
    return h;
  };
  const vs = 0.78; // fraction of v used by the sides
  const f = (u, v) => {
    const th = u * Math.PI * 2;
    let x, y, z;
    if (rootOnly || v <= vs) {
      const tv = rootOnly ? v : v / vs;
      const ya = crownOnly ? 0 : -t.lr, yb = rootOnly ? 0.4 : rim;
      y = ya + (yb - ya) * (crownOnly ? tv : 0.5 - 0.5 * Math.cos(tv * Math.PI));
      [x, z] = side(y, th);
    } else {
      const rho = 1 - (v - vs) / (1 - vs);
      const [rx, rz] = side(rim, th);
      x = rx * rho; z = rz * rho; y = occl(rho, th);
    }
    if (inflate) { const r = Math.hypot(x, z) || 1; x += x / r * inflate; z += z / r * inflate; y += inflate * 0.6 * (y > 0 ? 1 : 0); }
    return [x, y, z];
  };
  return paramGeometry(f, nu, nv);
}

export function toothGeometry(t, o = {}) {
  return t.kind === 'inc' || t.kind === 'can' ? anterior(t, o) : posterior(t, o);
}

/** Positions along an elliptical arch: returns [{t, pos, tangent, normal}] for 14 teeth. */
export function layout(jaw = 'upper') {
  const teeth = jaw === 'upper' ? UPPER : LOWER;
  const A = jaw === 'upper' ? 26 : 23.5, B = jaw === 'upper' ? 38 : 35;
  // arc-length table of the ellipse x = A sin φ, z = B cos φ
  const tab = [[0, 0]]; let L = 0;
  for (let i = 1; i <= 2000; i++) { const p0 = (i - 1) / 2000 * 1.9, p1 = i / 2000 * 1.9; L += Math.hypot(A * (Math.sin(p1) - Math.sin(p0)), B * (Math.cos(p1) - Math.cos(p0))); tab.push([p1, L]); }
  const phiAt = s => { let lo = 0, hi = tab.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m][1] < s) lo = m; else hi = m; } return tab[hi][0]; };
  const out = [];
  for (const sign of [1, -1]) {
    let s = 0;
    teeth.forEach((t, i) => {
      const c = s + t.w / 2 + 0.15; s += t.w + 0.3;
      const phi = phiAt(c) * sign;
      const pos = new THREE.Vector3(A * Math.sin(phi), 0, B * Math.cos(phi) - B * 0.55);
      const tangent = new THREE.Vector3(A * Math.cos(phi), 0, -B * Math.sin(phi)).normalize().multiplyScalar(sign);
      const normal = new THREE.Vector3(Math.sin(phi) / A, 0, Math.cos(phi) / B).normalize();
      out.push({ t, pos, tangent, normal, index: i, side: sign });
    });
  }
  return out;
}

/** Merged geometry of a whole arch. part: 'full' | 'crown' | 'root'. Upper jaw is mirrored (crowns point down). */
export function archGeometry(jaw = 'upper', { part = 'full', inflate = 0, gap = 1.2, nu, nv, exclude = [] } = {}) {
  const geos = [];
  for (const L of layout(jaw)) {
    if (exclude.includes(L.index)) continue;
    const g = toothGeometry(L.t, { crownOnly: part === 'crown', rootOnly: part === 'root', inflate, nu, nv });
    const m = new THREE.Matrix4().makeBasis(L.tangent, new THREE.Vector3(0, 1, 0), L.normal);
    if (jaw === 'upper') m.premultiply(new THREE.Matrix4().makeScale(1, -1, 1));
    m.setPosition(L.pos.x, jaw === 'upper' ? gap / 2 + L.t.hc * 0.98 : -gap / 2 - L.t.hc * 0.98, L.pos.z);
    g.applyMatrix4(m);
    if (m.determinant() < 0) { // mirrored: fix triangle winding
      const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const tmp = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = tmp; }
    }
    g.computeVertexNormals();
    geos.push(g);
  }
  return mergeGeometries(geos);
}

export { UPPER, LOWER };
