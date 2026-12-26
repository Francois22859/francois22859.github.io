// Obiectiv de cameră 3D care urmărește mouse-ul.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const host = document.querySelector('.fx-lens');
if (host) init(host);

function init(host) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 833px)').matches;
  const ACCENT = 0xff6a2b;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.8;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 9);

  // lumini: cheie rece slabă, contur portocaliu din spate-dreapta
  const key = new THREE.DirectionalLight(0xffffff, 1.2); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.PointLight(ACCENT, 110, 20); rim.position.set(3.5, 1.5, -1.5); scene.add(rim);
  const rim2 = new THREE.PointLight(0xff9f5a, 25, 20); rim2.position.set(-3, -2.5, 2); scene.add(rim2);

  const lens = new THREE.Group();
  scene.add(lens);

  // ---- texturi desenate în canvas ----
  function canvasTex(w, h, draw, color = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  // inelul de focalizare: striații fine (bump)
  const knurl = canvasTex(1024, 64, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) { g.fillStyle = '#ffffff'; g.fillRect(x, 0, 4, h); }
  }, false);
  knurl.wrapS = THREE.RepeatWrapping; knurl.repeat.set(2, 1);
  // banda cu inscripții
  const label = canvasTex(2048, 96, (g, w, h) => {
    g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, w, h);
    g.font = '600 44px Inter, -apple-system, Helvetica, Arial, sans-serif';
    g.textBaseline = 'middle';
    g.fillStyle = '#e8e8ea';
    g.fillText('FRANCO VISION', 60, h / 2);
    g.fillStyle = '#ff6a2b';
    g.fillText('30mm  1:1.4', 520, h / 2);
    g.fillStyle = '#8e8e93';
    g.fillText('∞  10  3  1.5  0.8  0.5  0.3m', 900, h / 2);
    g.fillText('DC  DN  ⌀62', 1600, h / 2);
  });

  const black = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.42, metalness: 0.65 });
  const satin = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.6, metalness: 0.4 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.75, metalness: 0.3, bumpMap: knurl, bumpScale: 2.2 });
  const orange = new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.35, metalness: 0.3, emissive: ACCENT, emissiveIntensity: 0.35 });
  const labelMat = new THREE.MeshStandardMaterial({ map: label, roughness: 0.5, metalness: 0.3 });

  // corpul, construit din inele de-a lungul axei Z (fața spre cameră = +Z)
  function ring(rTop, rBot, len, z, mat, seg = 128, open = false) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, seg, 1, open), mat);
    m.rotation.x = Math.PI / 2; m.position.z = z; lens.add(m); return m;
  }
  ring(0.92, 0.92, 0.25, -1.45, satin);                 // montura
  ring(0.82, 0.82, 0.12, -1.62, black);
  ring(1.0, 0.95, 0.9, -0.85, black);                   // corp spate
  ring(1.06, 1.06, 0.62, -0.05, grip);                  // inel focalizare
  ring(1.02, 1.02, 0.04, 0.31, orange);                 // inelul portocaliu
  const lab = ring(1.01, 1.01, 0.2, 0.46, labelMat);    // inscripții
  lab.rotation.y = 0.0;
  ring(1.08, 1.02, 0.28, 0.7, black);                   // capătul din față
  // buza frontală: un tor subțire
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.05, 24, 128), satin);
  lip.position.z = 0.84; lens.add(lip);
  // interiorul tubului, întunecat
  ring(0.94, 0.94, 0.3, 0.7, new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9, side: THREE.BackSide }), 96, true);

  // ---- sticla: lentila frontală bombată, cu tratament antireflex irizat ----
  const glassR = 0.9, curve = 2.4;
  const theta = Math.asin(glassR / curve);
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(curve, 128, 64, 0, Math.PI * 2, 0, theta),
    new THREE.MeshPhysicalMaterial({
      color: 0x07070a, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03,
      iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [260, 720],
      envMapIntensity: 1.6, specularIntensity: 1,
    })
  );
  glass.rotation.x = Math.PI / 2;
  glass.position.z = 0.62 - curve * Math.cos(theta) + 0.12;
  lens.add(glass);
  // elementele din interior: reflexii mai mici, decalate
  [[0.62, 0.35, 0x140a06], [0.4, 0.18, 0x0a0a14]].forEach(([r, z, c]) => {
    const th = Math.asin(r / 1.4);
    const el = new THREE.Mesh(new THREE.SphereGeometry(1.4, 96, 32, 0, Math.PI * 2, 0, th),
      new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, clearcoat: 1, iridescence: 0.8, iridescenceThicknessRange: [300, 600], envMapIntensity: 1.2 }));
    el.rotation.x = Math.PI / 2; el.position.z = z - 1.4 * Math.cos(th); lens.add(el);
  });

  lens.rotation.set(0.18, -0.42, 0);

  // ---- mouse: obiectivul se întoarce spre cursor ----
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  if (!mobile) addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    target.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
    target.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
  }, { passive: true });

  function size() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (reduce) render();
  }
  new ResizeObserver(size).observe(host);
  size();

  let t = 0, last = performance.now(), running = false, visible = true;
  function render() { renderer.render(scene, camera); }
  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05); last = now; t += dt;
    cur.x += (target.x - cur.x) * 0.06;
    cur.y += (target.y - cur.y) * 0.06;
    // progresul de scroll: obiectivul se întoarce spre tine pe măsură ce ajungi la portofoliu
    const r = host.getBoundingClientRect();
    const p = Math.max(-1, Math.min(1, (innerHeight / 2 - (r.top + r.height / 2)) / innerHeight));
    lens.rotation.y = -0.5 - p * 0.7 + cur.x * 0.45 + Math.sin(t * 0.4) * 0.04;
    lens.rotation.x = 0.2 + p * 0.3 + cur.y * 0.3 + Math.cos(t * 0.33) * 0.03;
    lens.position.y = Math.sin(t * 0.6) * 0.06;
    lab.rotation.y = p * 2.4; // inelul de focalizare se rotește cu scroll-ul
    render();
    requestAnimationFrame(frame);
  }
  function start() { if (running || reduce || !visible || document.hidden) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  function stop() { running = false; }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if (reduce) render(); else start();
  host.classList.add('on');
}
