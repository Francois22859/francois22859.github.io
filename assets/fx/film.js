// Banda de film 3D din cadrele clipurilor, în spatele hero-ului.
import * as THREE from 'three';

const host = document.querySelector('.fx-film');
if (host) init(host);

function init(host) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 833px)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 8, 17);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0, 12);

  // ---- textura benzii: cadre verticale cu perforații ----
  const thumbs = ['pick-gta6', 'magnolia-apartament', 'pick-box', 'magnolia-teren52', 'pick-bercea', 'magnolia-vila',
    'pick-jocuri', 'magnolia-1mai-franco', 'pick-copii', 'magnolia-teren46', 'pick-dulciuri', 'magnolia-1mai-a',
    'pick-colaj', 'pick-colet'];
  const CW = 200, CH = 400, BORDER = 46, IMG_W = 170, IMG_H = CH - BORDER * 2;
  const atlas = document.createElement('canvas');
  atlas.width = CW * thumbs.length; atlas.height = CH;
  const g = atlas.getContext('2d');
  const tex = new THREE.CanvasTexture(atlas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  function drawBase() {
    g.clearRect(0, 0, atlas.width, atlas.height);
    g.fillStyle = '#120d0a';
    g.fillRect(0, 0, atlas.width, atlas.height);
    // perforații: găuri transparente, sus și jos
    const holeW = 22, holeH = 15, step = CW / 4;
    for (let x = step / 2; x < atlas.width; x += step) {
      for (const y of [BORDER / 2, CH - BORDER / 2]) {
        g.save();
        g.globalCompositeOperation = 'destination-out';
        roundRect(g, x - holeW / 2, y - holeH / 2, holeW, holeH, 4);
        g.fill();
        g.restore();
      }
    }
    // cadrele goale, cu o margine portocalie fină
    thumbs.forEach((_, i) => {
      const x = i * CW + (CW - IMG_W) / 2;
      g.fillStyle = '#1d1612';
      g.fillRect(x, BORDER, IMG_W, IMG_H);
    });
    tex.needsUpdate = true;
  }
  drawBase();

  thumbs.forEach((name, i) => {
    const img = new Image();
    img.onload = () => {
      const x = i * CW + (CW - IMG_W) / 2;
      const s = Math.max(IMG_W / img.width, IMG_H / img.height);
      const w = img.width * s, h = img.height * s;
      g.save();
      g.beginPath(); g.rect(x, BORDER, IMG_W, IMG_H); g.clip();
      g.drawImage(img, x + (IMG_W - w) / 2, BORDER + (IMG_H - h) / 2, w, h);
      // ton cald de peliculă
      g.fillStyle = 'rgba(255,106,43,.10)';
      g.fillRect(x, BORDER, IMG_W, IMG_H);
      g.restore();
      tex.needsUpdate = true;
      if (reduce) render();
    };
    img.src = `assets/work/th/${name}.jpg`;
  });

  // ---- geometria: o fâșie lungă, curbată în 3D ----
  const L = 30, H = 1.9, SEG = 360;
  const geo = new THREE.PlaneGeometry(L, H, SEG, 1);
  const base = geo.attributes.position.array.slice();
  // câte cadre încap pe lungime, ca să păstreze proporția
  tex.repeat.set((L / H) / (atlas.width / atlas.height), 1);

  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, color: 0xddd3cb, fog: true });
  const strip = new THREE.Mesh(geo, mat);
  const group = new THREE.Group();
  group.add(strip);
  group.rotation.z = -0.1;
  group.position.y = -1.35;
  scene.add(group);

  function bend(t) {
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = base[i], y = base[i + 1];
      const a = 0.55 * Math.sin(x * 0.11 + t * 0.35);           // răsucire
      const z = 1.6 * Math.sin(x * 0.21 + t * 0.25) - 1.2;      // adâncime
      const yy = 0.7 * Math.sin(x * 0.16 + t * 0.2);            // undă verticală
      p[i] = x;
      p[i + 1] = yy + y * Math.cos(a);
      p[i + 2] = z + y * Math.sin(a);
    }
    geo.attributes.position.needsUpdate = true;
  }

  // ---- mouse: banda se înclină ușor ----
  const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  if (!mobile) addEventListener('pointermove', (e) => {
    target.x = (e.clientX / innerWidth - 0.5);
    target.y = (e.clientY / innerHeight - 0.5);
  }, { passive: true });

  function size() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // pe ecrane înguste camera se dă înapoi, ca banda să rămână întreagă
    camera.position.z = w / h < 1 ? 17 : 12;
    scene.fog.near = camera.position.z - 4; scene.fog.far = camera.position.z + 5;
    group.position.y = w / h < 1 ? -2.2 : -1.35;
    camera.updateProjectionMatrix();
    if (reduce) render();
  }
  new ResizeObserver(size).observe(host);
  size();

  let t = 0, last = performance.now(), running = false, visible = true;
  function render() { bend(t); renderer.render(scene, camera); }
  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    t += dt;
    tex.offset.x -= dt * 0.018;
    cur.x += (target.x - cur.x) * 0.05;
    cur.y += (target.y - cur.y) * 0.05;
    group.rotation.y = cur.x * 0.22;
    group.rotation.x = cur.y * 0.12;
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

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
