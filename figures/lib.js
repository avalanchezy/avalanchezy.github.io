import * as THREE from 'three';

export { THREE };
export const C = {
  paper: 0xf7f5ee, surface: 0xfffdf8, ink: 0x293d35, muted: 0x626d62, line: 0xd9ddd1,
  green: 0x35664c, sage: 0x9db59f, soft: 0xe8eddf, coral: 0xbe654b, coralSoft: 0xefc7b8,
  yellow: 0xeed78b, gray: 0xa9b0a7, enamel: 0xf1e9d6, dentin: 0xe7dcc0,
};
export const hex = n => '#' + n.toString(16).padStart(6, '0');

export const stage = document.getElementById('stage');

/** WebGL canvas placed at (x, y) with CSS size w×h, transparent. */
export function renderer({ x = 0, y = 0, w = 960, h = 640 } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(2);
  r.setSize(w, h);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0x000000, 0);
  Object.assign(r.domElement.style, { left: x + 'px', top: y + 'px' });
  stage.prepend(r.domElement);
  r.rect = { x, y, w, h };
  return r;
}

/** Orthographic camera where 1 world unit = `ppu` CSS pixels, centred on `target`. */
export function ortho(r, { ppu = 10, pos = [0, 0, 100], target = [0, 0, 0], up = [0, 1, 0] } = {}) {
  const { w, h } = r.rect;
  const cam = new THREE.OrthographicCamera(-w / 2 / ppu, w / 2 / ppu, h / 2 / ppu, -h / 2 / ppu, 0.1, 5000);
  cam.position.set(...pos); cam.up.set(...up); cam.lookAt(...target);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
}

export function persp(r, { fov = 30, pos = [0, 0, 100], target = [0, 0, 0], up = [0, 1, 0] } = {}) {
  const { w, h } = r.rect;
  const cam = new THREE.PerspectiveCamera(fov, w / h, 0.1, 5000);
  cam.position.set(...pos); cam.up.set(...up); cam.lookAt(...target);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
}

/** Soft studio lighting for matte, paper-like forms. */
export function lights(scene, { key = [-4, 6, 5], intensity = 1 } = {}) {
  scene.add(new THREE.HemisphereLight(0xfffdf6, 0xb9c4b4, 1.35 * intensity));
  const d = new THREE.DirectionalLight(0xfff8ec, 1.55 * intensity); d.position.set(...key); scene.add(d);
  const f = new THREE.DirectionalLight(0xe9f0ff, 0.35 * intensity); f.position.set(5, 1, 3); scene.add(f);
  const rim = new THREE.DirectionalLight(0xffffff, 0.45 * intensity); rim.position.set(2, 3, -6); scene.add(rim);
  return d;
}

export function clay(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });
}

/** Inverted-hull outline: pushes back faces outward along normals. */
export function outline(mesh, { width = 0.06, color = C.ink, opacity = 1, geometry } = {}) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, transparent: opacity < 1, opacity });
  m.onBeforeCompile = s => {
    s.uniforms.uW = { value: width };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uW;');
  };
  const o = new THREE.Mesh(geometry || mesh.geometry, m);
  o.renderOrder = -1;
  mesh.add(o);
  return o;
}

/** Project a world point to stage CSS coordinates for the SVG overlay. */
export function project(r, cam, p) {
  const v = new THREE.Vector3(...(Array.isArray(p) ? p : [p.x, p.y, p.z])).project(cam);
  return [r.rect.x + (v.x + 1) / 2 * r.rect.w, r.rect.y + (1 - v.y) / 2 * r.rect.h];
}

/** Grid-parametric surface: f(u, v) -> [x, y, z], u around (wraps if closedU), v along. */
export function paramGeometry(f, nu, nv, { closedU = true } = {}) {
  const pos = [], idx = [];
  const cols = closedU ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const i2 = closedU ? (i + 1) % nu : i + 1;
    const a = j * cols + i, b = j * cols + i2, c = (j + 1) * cols + i, d = (j + 1) * cols + i2;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Soft elliptical contact shadow on a plane (y-up). */
export function blobShadow(scene, { x = 0, y = 0, z = 0, rx = 4, rz = 2, opacity = 0.18, color = '#5b6b5f' } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2, rz * 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m);
  return m;
}

/** Round, depth-tested point sprites. */
export function points(positions, colors, { size = 3, opacity = 1, attenuate = false } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.beginPath(); x.arc(32, 32, 29, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
  const m = new THREE.PointsMaterial({ size, sizeAttenuation: attenuate, map: new THREE.CanvasTexture(c), alphaTest: 0.5,
    vertexColors: !!colors, transparent: opacity < 1, opacity });
  return new THREE.Points(g, m);
}

export function lineMat(color = C.ink, o = {}) {
  return new THREE.LineBasicMaterial({ color, ...o });
}

/** Deterministic PRNG so renders are reproducible. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------------- SVG overlay helpers ---------------- */
const NS = 'http://www.w3.org/2000/svg';
export const svg = (() => {
  let s = stage.querySelector('svg.overlay');
  if (!s) { s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'overlay'); s.setAttribute('viewBox', '0 0 960 640'); stage.append(s); }
  const defs = document.createElementNS(NS, 'defs');
  defs.innerHTML = ['ink', 'green', 'coral', 'muted'].map(k => `
    <marker id="ah-${k}" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
      <path d="M1.5 1.5 L10 6 L1.5 10.5" fill="none" stroke="var(--${k === 'ink' ? 'ink' : k})" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></marker>`).join('');
  s.prepend(defs);
  return s;
})();

export function el(tag, attrs = {}, parent = svg) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (k === 'text') e.textContent = v; else e.setAttribute(k, v);
  parent.append(e);
  return e;
}

export function text(str, x, y, { cls = 'lbl', anchor = 'middle', fill, size, weight, rotate, parent } = {}) {
  const t = el('text', { x, y, class: cls, 'text-anchor': anchor }, parent);
  if (fill) t.style.fill = fill;
  if (size) t.style.fontSize = size + 'px';
  if (weight) t.style.fontWeight = weight;
  if (rotate) t.setAttribute('transform', `rotate(${rotate} ${x} ${y})`);
  // allow simple italics / subscripts via tspans: "text|i:z|"
  const parts = str.split('|');
  if (parts.length > 1) {
    t.textContent = '';
    parts.forEach(p => {
      if (!p) return;
      const sp = el('tspan', {}, t);
      if (p.startsWith('i:')) { sp.textContent = p.slice(2); sp.style.fontStyle = 'italic'; sp.style.fontFamily = "'DM Serif Display', serif"; }
      else if (p.startsWith('sub:')) { sp.textContent = p.slice(4); sp.setAttribute('baseline-shift', 'sub'); sp.style.fontSize = '0.7em'; }
      else sp.textContent = p;
    });
  } else t.textContent = str;
  return t;
}

export function path(d, { stroke = 'var(--ink)', width = 2, fill = 'none', dash, head, tail, opacity, cap = 'round', parent } = {}) {
  const p = el('path', { d, fill, stroke, 'stroke-width': width, 'stroke-linecap': cap, 'stroke-linejoin': 'round' }, parent);
  if (dash) p.setAttribute('stroke-dasharray', dash);
  if (head) p.setAttribute('marker-end', `url(#ah-${head})`);
  if (tail) p.setAttribute('marker-start', `url(#ah-${tail})`);
  if (opacity != null) p.setAttribute('opacity', opacity);
  return p;
}

export function arrow(x1, y1, x2, y2, { color = 'ink', width = 2.2, bend = 0, dash, opacity } = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
  const cx = mx - dy / L * bend, cy = my + dx / L * bend;
  return path(`M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`, { stroke: `var(--${color})`, width, head: color, dash, opacity });
}

/** Numbered step badge. */
export function badge(n, x, y, { color = 'var(--green)', r = 14 } = {}) {
  el('circle', { cx: x, cy: y, r, fill: color });
  const t = text(String(n), x, y + 6.2, { cls: 'step' });
  return t;
}

export function done() { requestAnimationFrame(() => requestAnimationFrame(() => { window.__ready = true; })); }
