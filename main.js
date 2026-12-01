// Request Journey — one glowing request packet travels through a backend
// (gateway → rate limiter → Kafka → Postgres → SSE) and is delivered to a
// workstation by the lake in Srinagar. Scroll position drives the packet.
import * as THREE from 'three';

const SIGNAL = 0xf2a93b;
const COOL = 0x5eead4;
const BG = 0x0b0c0e;
const root = document.documentElement;

// ---------- non-3D bits (always run) ----------
const panels = document.querySelectorAll('.panel');
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('in')),
  { threshold: 0.15 }
);
panels.forEach((p) => io.observe(p));

const istFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
const tick = () => { document.getElementById('localtime').textContent = istFmt.format(new Date()); };
tick(); setInterval(tick, 30000);
const istHour = Number(istFmt.format(new Date()).slice(0, 2));
const isDay = istHour >= 6 && istHour < 18;

// ?3d=1 forces the scene on (useful for testing on machines with reduced motion set)
const force3d = new URLSearchParams(location.search).has('3d');
const reduceMotion = !force3d && matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

// cursor-following spotlight border on project cards
document.querySelectorAll('.spot').forEach((card) => {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });
});

// highlight the nav link for the section in view
const navLinks = [...document.querySelectorAll('.nav nav a')];
const navIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
['work', 'projects', 'stack', 'contact'].forEach((id) => navIO.observe(document.getElementById(id)));

// "Quick view" turns the 3D scene off for people who want to skim
let sceneStarted = false;
const toggle = document.querySelector('.quick-toggle');
const syncToggle = () => toggle.setAttribute('aria-pressed', String(root.classList.contains('quick')));
syncToggle();
toggle.addEventListener('click', () => {
  const quick = root.classList.toggle('quick');
  localStorage.setItem('quick', quick ? '1' : '0');
  syncToggle();
  if (!quick && !sceneStarted && !root.classList.contains('no3d')) startScene();
});

function startScene() { sceneStarted = true; initScene(); }

if (reduceMotion || !webglOK()) {
  root.classList.add('no3d');
} else if (!root.classList.contains('quick')) {
  startScene();
}

// ---------- 3D ----------
function initScene() {
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const bg = new THREE.Color(BG);
  const skyColor = new THREE.Color(isDay ? 0x4d6b8f : 0x0a1124);
  scene.background = bg.clone();
  scene.fog = new THREE.Fog(BG, 18, 95);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 400);

  scene.add(new THREE.HemisphereLight(0x9fb4d6, 0x0b0d12, 0.6));
  const key = new THREE.DirectionalLight(isDay ? 0xffd9a8 : 0x9db7ff, isDay ? 1.6 : 0.7);
  key.position.set(-30, 40, -180);
  scene.add(key);

  // Floor grid — the "network"
  const grid = new THREE.GridHelper(320, 160, 0x1d2a36, 0x111820);
  grid.position.set(0, 0, -100);
  scene.add(grid);

  const mat = {
    wire: new THREE.MeshBasicMaterial({ color: COOL, transparent: true, opacity: 0.85 }),
    cool: new THREE.MeshStandardMaterial({ color: 0x13202a, emissive: COOL, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x151b24, roughness: 0.6, metalness: 0.4 }),
    signal: new THREE.MeshBasicMaterial({ color: SIGNAL }),
    red: new THREE.MeshBasicMaterial({ color: 0xff5a5f }),
  };

  // ---- path the packet follows ----
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.4, 16),
    new THREE.Vector3(0, 1.4, 0),      // gateway
    new THREE.Vector3(5, 1.4, -20),
    new THREE.Vector3(9, 1.4, -40),    // rate limiter
    new THREE.Vector3(2, 1.4, -60),
    new THREE.Vector3(-8, 1.4, -80),   // kafka
    new THREE.Vector3(-1, 1.4, -100),
    new THREE.Vector3(8, 1.4, -120),   // postgres
    new THREE.Vector3(3, 1.6, -140),
    new THREE.Vector3(0, 2.0, -160),   // sse
    new THREE.Vector3(0, 2.2, -182),
    new THREE.Vector3(0, 2.4, -204),   // workstation
  ], false, 'catmullrom', 0.3);

  // faint guide line along the path
  const pathGeo = new THREE.BufferGeometry().setFromPoints(curve.getSpacedPoints(400));
  const guide = new THREE.Line(pathGeo, new THREE.LineDashedMaterial({ color: 0x2a3a48, dashSize: 0.6, gapSize: 0.5 }));
  guide.computeLineDistances();
  scene.add(guide);

  // helper: text label as sprite
  function label(text, color = '#5eead4', scale = 1) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 128;
    const g = c.getContext('2d');
    g.font = '600 56px "JetBrains Mono", monospace';
    g.fillStyle = color;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 512, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.scale.set(8 * scale, 1 * scale, 1);
    return s;
  }

  const animators = [];

  // ---- STATION 0: API gateway ----
  {
    const g = new THREE.Group();
    g.position.set(0, 0, 0);
    const outer = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.06, 8, 96), mat.wire);
    outer.position.y = 4;
    const inner = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.03, 8, 64, Math.PI * 1.5), mat.signal);
    inner.position.y = 4;
    const pillarGeo = new THREE.BoxGeometry(0.5, 8, 0.5);
    const pl = new THREE.Mesh(pillarGeo, mat.dark); pl.position.set(-4.6, 4, 0);
    const pr = pl.clone(); pr.position.x = 4.6;
    const l = label('API GATEWAY'); l.position.set(0, 9.2, 0);
    g.add(outer, inner, pl, pr, l);
    scene.add(g);
    animators.push((t) => { inner.rotation.z = t * 0.6; outer.rotation.z = -t * 0.1; });
  }

  // ---- STATION 1: Redis sliding-window rate limiter ----
  {
    const g = new THREE.Group();
    g.position.set(9, 0, -40);
    g.rotation.y = -0.35;
    const bars = [];
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1, 0.55), mat.cool);
      b.position.set(-7.5 + i * 0.75, 0.5, -7);
      g.add(b); bars.push(b);
    }
    // the gate itself
    const frameGeo = new THREE.BoxGeometry(0.35, 5, 0.35);
    const fl = new THREE.Mesh(frameGeo, mat.dark); fl.position.set(-2.4, 2.5, 0);
    const fr = fl.clone(); fr.position.x = 2.4;
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 0.35), mat.dark); top.position.y = 5;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 0.12), mat.signal); beam.position.y = 4.4;
    const l = label('RATE LIMIT · REDIS'); l.position.set(0, 6.6, 0);
    const l2 = label('429', '#ff5a5f', 0.8); l2.position.set(3.8, 3.2, 0); l2.material.opacity = 0;
    g.add(fl, fr, top, beam, l, l2);
    scene.add(g);
    const heights = bars.map(() => Math.random());
    let last = 0;
    animators.push((t) => {
      if (t - last > 0.45) { last = t; heights.shift(); heights.push(Math.random()); }
      bars.forEach((b, i) => {
        const h = 0.3 + heights[i] * 3.2;
        b.scale.y += (h - b.scale.y) * 0.15;
        b.position.y = b.scale.y / 2;
      });
      // every few seconds a request gets throttled: beam drops and flashes red
      const phase = t % 4;
      const blocked = phase > 3.2;
      beam.material = blocked ? mat.red : mat.signal;
      beam.position.y = blocked ? 1.6 : 4.4;
      l2.material.opacity = blocked ? 1 : 0;
    });
  }

  // ---- STATION 2: Kafka topic with 3 partitions ----
  {
    const g = new THREE.Group();
    g.position.set(-8, 0, -80);
    g.rotation.y = 0.4;
    const msgs = [];
    const msgGeo = new THREE.BoxGeometry(0.7, 0.7, 0.7);
    for (let p = 0; p < 3; p++) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(16, 0.12, 1.1), mat.dark);
      rail.position.set(-10, 0.6 + p * 1.6, -2 + p * 0.2);
      g.add(rail);
      for (let m = 0; m < 6; m++) {
        const cube = new THREE.Mesh(msgGeo, m === 2 && p === 1 ? mat.signal : mat.cool);
        cube.userData = { lane: p, off: m / 6 + p * 0.07 };
        g.add(cube); msgs.push(cube);
      }
    }
    const l = label('KAFKA · ota-sync', '#5eead4'); l.position.set(-10, 6.4, -2);
    const l2 = label('p0  p1  p2', '#8d97a8', 0.6); l2.position.set(-19.5, 2.2, -2);
    g.add(l, l2);
    scene.add(g);
    animators.push((t) => {
      msgs.forEach((c) => {
        const { lane, off } = c.userData;
        const u = (t * (0.07 + lane * 0.015) + off) % 1;
        c.position.set(-18 + u * 16, 1.05 + lane * 1.6, -2 + lane * 0.2);
        c.rotation.y = u * Math.PI;
      });
    });
  }

  // ---- STATION 3: Postgres primary + replicas with connection pool ----
  {
    const g = new THREE.Group();
    g.position.set(8, 0, -120);
    const nodes = [[0, 0, -4, 1.3], [-5, 0, -7, 1], [5, 0, -7, 1]];
    const orbiters = [];
    nodes.forEach(([x, , z, s], i) => {
      for (let d = 0; d < 3; d++) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.4 * s, 1.4 * s, 0.7 * s, 32), i === 0 ? mat.cool : mat.dark);
        disc.position.set(x, 0.4 * s + d * 0.85 * s, z);
        g.add(disc);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45 * s, 0.025, 6, 48), mat.wire);
      ring.rotation.x = Math.PI / 2; ring.position.set(x, 2.6 * s, z);
      g.add(ring);
    });
    // replication links
    const linkMat = new THREE.LineBasicMaterial({ color: COOL, transparent: true, opacity: 0.5 });
    [[1], [2]].forEach(([i]) => {
      const a = new THREE.Vector3(nodes[0][0], 1.4, nodes[0][2]);
      const b = new THREE.Vector3(nodes[i][0], 1.2, nodes[i][2]);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), linkMat));
    });
    // pooled connections orbiting the primary
    for (let k = 0; k < 8; k++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), k % 3 === 0 ? mat.signal : mat.wire);
      o.userData.k = k;
      g.add(o); orbiters.push(o);
    }
    const l = label('POSTGRES · pool=8'); l.position.set(0, 6.2, -4);
    g.add(l);
    scene.add(g);
    animators.push((t) => {
      orbiters.forEach((o) => {
        const a = t * 0.8 + (o.userData.k / 8) * Math.PI * 2;
        o.position.set(Math.cos(a) * 2.6, 1.8 + Math.sin(a * 2) * 0.5, -4 + Math.sin(a) * 2.6);
      });
    });
  }

  // ---- STATION 4: Server-Sent Events stream ----
  {
    const g = new THREE.Group();
    g.position.set(0, 0, -162);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.6, 6), mat.dark);
    base.position.set(-6, 0.3, 0);
    const client = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2, 0.15), mat.cool);
    client.position.set(6, 4.5, 0);
    g.add(base, client);
    const N = 360;
    const pos = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: SIGNAL, size: 0.12, transparent: true, opacity: 0.9, depthWrite: false }));
    g.add(pts);
    const seeds = Array.from({ length: N }, () => Math.random());
    const l = label('SSE  text/event-stream'); l.position.set(0, 8, 0);
    g.add(l);
    scene.add(g);
    animators.push((t) => {
      for (let i = 0; i < N; i++) {
        const u = (seeds[i] + t * 0.12) % 1;
        const a = seeds[i] * 40 + u * 10;
        // arc from server (-6,0.6) to client (6,4.5) with a helix wobble
        pos[i * 3] = -6 + u * 12;
        pos[i * 3 + 1] = 0.6 + u * 3.9 + Math.sin(u * Math.PI) * 3 + Math.sin(a) * 0.35;
        pos[i * 3 + 2] = Math.cos(a) * 0.35;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }

  // ---- STATION 5: workstation by the lake, Zabarwan-style ridge behind ----
  let screenTex;
  {
    const g = new THREE.Group();
    g.position.set(0, 0, -214);

    // mountains: displaced plane with flat shading
    const mg = new THREE.PlaneGeometry(260, 60, 90, 18);
    mg.rotateX(-Math.PI / 2);
    const mp = mg.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const x = mp.getX(i), z = mp.getZ(i);
      const back = THREE.MathUtils.clamp((-z + 30) / 60, 0, 1); // 0 front, 1 back
      const ridge = Math.sin(x * 0.045) * 7 + Math.sin(x * 0.11 + 1.3) * 4 + Math.sin(x * 0.27) * 1.6;
      const h = (12 + ridge + Math.random() * 1.8) * Math.pow(back, 1.6);
      mp.setY(i, Math.max(0, h));
    }
    mg.computeVertexNormals();
    const mountains = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({
      color: isDay ? 0x3a4a5e : 0x1a2233, flatShading: true, roughness: 0.95,
    }));
    mountains.position.set(0, 0, -60);
    // snow caps via second layer: lighter tone near peaks
    const colors = [];
    const snow = new THREE.Color(isDay ? 0xe8eef5 : 0x8fa2c4), rock = new THREE.Color(isDay ? 0x3a4a5e : 0x1a2233);
    for (let i = 0; i < mp.count; i++) {
      const y = mp.getY(i);
      const c = rock.clone().lerp(snow, THREE.MathUtils.smoothstep(y, 13, 19));
      colors.push(c.r, c.g, c.b);
    }
    mg.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mountains.material.vertexColors = true;
    mountains.material.color.set(0xffffff);

    // lake
    const lake = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 70),
      new THREE.MeshStandardMaterial({ color: isDay ? 0x1d3550 : 0x0a1628, roughness: 0.15, metalness: 0.8 })
    );
    lake.rotation.x = -Math.PI / 2; lake.position.set(0, 0.05, -18);

    // shoreline deck + desk
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.8 }));
    deck.position.set(0, 0.15, 6);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 1.8), new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.6 }));
    desk.position.set(0, 1.6, 4);
    const legGeo = new THREE.BoxGeometry(0.12, 1.45, 0.12);
    const legMat = mat.dark;
    [[-1.95, 3.25], [1.95, 3.25], [-1.95, 4.75], [1.95, 4.75]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(legGeo, legMat); leg.position.set(x, 0.85, z); g.add(leg);
    });
    // monitor with live terminal
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 300;
    screenTex = new THREE.CanvasTexture(sc); screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.userData = { ctx: sc.getContext('2d') };
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.1), mat.dark);
    monitor.position.set(0, 2.75, 3.7);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 1.45), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
    screen.position.set(0, 2.75, 3.76);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.15), mat.dark); stand.position.set(0, 1.9, 3.7);
    const glow = new THREE.PointLight(SIGNAL, 6, 8); glow.position.set(0, 2.8, 5);

    // moon or sun
    const orb = new THREE.Mesh(new THREE.SphereGeometry(isDay ? 5 : 3.5, 32, 32),
      new THREE.MeshBasicMaterial({ color: isDay ? 0xffc98a : 0xe8ecff }));
    orb.position.set(-40, isDay ? 22 : 34, -110);

    const l = label('SRINAGAR · 200 OK', '#ffb547'); l.position.set(0, 5.4, 3.5);
    g.add(mountains, lake, deck, desk, monitor, screen, stand, glow, orb, l);

    // stars at night
    if (!isDay) {
      const S = 700, sp = new Float32Array(S * 3);
      for (let i = 0; i < S; i++) {
        sp[i * 3] = (Math.random() - 0.5) * 300;
        sp[i * 3 + 1] = 20 + Math.random() * 90;
        sp[i * 3 + 2] = -60 - Math.random() * 80;
      }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.8 })));
    }
    scene.add(g);
  }

  function drawScreen(t) {
    const g = screenTex.userData.ctx;
    g.fillStyle = '#0b0f16'; g.fillRect(0, 0, 512, 300);
    g.font = '22px "JetBrains Mono", monospace';
    const lines = [
      ['#8d97a8', '$ curl -i /zubair-yousuf'],
      ['#5eead4', 'HTTP/1.1 200 OK'],
      ['#8d97a8', 'x-ratelimit-remaining: 99'],
      ['#8d97a8', 'content-type: application/json'],
      ['#e8ecf2', '{ "role": "backend engineer",'],
      ['#e8ecf2', '  "status": "open to work" }'],
    ];
    lines.forEach(([c, s], i) => { g.fillStyle = c; g.fillText(s, 22, 42 + i * 38); });
    if (Math.floor(t * 2) % 2) { g.fillStyle = '#ffb547'; g.fillRect(22, 262, 12, 22); }
    screenTex.needsUpdate = true;
  }

  // ---- the request packet ----
  const packet = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), mat.signal);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.7, 24, 24),
    new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0.18, depthWrite: false }));
  const plight = new THREE.PointLight(SIGNAL, 14, 14);
  packet.add(core, halo, plight);
  scene.add(packet);

  const TRAIL = 48;
  const trailPos = new Float32Array(TRAIL * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0.55 }));
  scene.add(trail);
  const history = [];

  // ---- scroll → progress ----
  const stations = [...document.querySelectorAll('[data-station]')];
  const hops = [...document.querySelectorAll('.hops li')];
  const msEl = document.getElementById('ms');
  const hud = document.querySelector('.hud');
  // curve parameter where each station sits (matches the control points above)
  // (arc-length parameter of the point on the path nearest each station's control point)
  const stationIdx = [1, 3, 5, 7, 9, 11];
  const samples = curve.getSpacedPoints(1000);
  const stationT = stationIdx.map((ci) => {
    const cp = curve.points[ci];
    let best = 0, bd = Infinity;
    samples.forEach((s, i) => { const d = s.distanceToSquared(cp); if (d < bd) { bd = d; best = i; } });
    return best / 1000;
  });

  function scrollTarget() {
    // map scroll so each section's centre lines up with its station on the curve
    const mid = scrollY + innerHeight / 2;
    const centres = stations.map((s) => s.offsetTop + s.offsetHeight / 2);
    if (mid <= centres[0]) return centres[0] <= innerHeight / 2 ? 0 : THREE.MathUtils.mapLinear(mid, innerHeight / 2, centres[0], 0, stationT[0]);
    for (let i = 0; i < centres.length - 1; i++) {
      if (mid <= centres[i + 1]) return THREE.MathUtils.mapLinear(mid, centres[i], centres[i + 1], stationT[i], stationT[i + 1]);
    }
    return 1;
  }

  let progress = 0;
  const clock = new THREE.Clock();
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; });

  function frame() {
    if (root.classList.contains('quick')) { clock.getDelta(); requestAnimationFrame(frame); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const raw = scrollTarget();
    const target = Number.isFinite(raw) ? THREE.MathUtils.clamp(raw, 0, 1) : progress;
    progress += (target - progress) * (1 - Math.exp(-dt * 4));

    // packet
    const p = curve.getPointAt(progress);
    packet.position.copy(p);
    packet.position.y += Math.sin(t * 3) * 0.08;
    core.rotation.set(t, t * 1.3, 0);
    halo.scale.setScalar(1 + Math.sin(t * 4) * 0.12);

    history.unshift(packet.position.clone());
    if (history.length > TRAIL) history.pop();
    for (let i = 0; i < TRAIL; i++) {
      const h = history[Math.min(i, history.length - 1)];
      trailPos[i * 3] = h.x; trailPos[i * 3 + 1] = h.y; trailPos[i * 3 + 2] = h.z;
    }
    trailGeo.attributes.position.needsUpdate = true;

    // camera: trail behind and above the packet, look slightly ahead
    // fixed chase offset (path always heads into -z, stations sit off to the side)
    camPos.copy(p);
    camPos.x += mouse.x * 2 - p.x * 0.35; // drift toward centre line so side stations stay in frame
    camPos.y += 4.2 - mouse.y * 1.2;
    camPos.z += 13;
    // start: pull back so the whole gateway frames the hero
    const pull = 1 - THREE.MathUtils.smoothstep(progress, 0, 0.1);
    camPos.z += pull * 6;
    camPos.y += pull * 0.8;
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 6));
    look.copy(curve.getPointAt(Math.min(progress + 0.04, 1)));
    look.x *= 0.7;
    look.y += 2;
    tmp.lerp(look, 1 - Math.exp(-dt * 6));
    camera.lookAt(tmp);

    // finale: open the sky and push fog back
    const f = THREE.MathUtils.smoothstep(progress, 0.82, 0.98);
    scene.background.copy(bg).lerp(skyColor, f);
    scene.fog.color.copy(scene.background);
    scene.fog.far = 95 + f * 160;
    grid.material.opacity = 1 - f;
    grid.material.transparent = true;

    animators.forEach((a) => a(t));
    drawScreen(t);

    // HUD
    let hop = 0;
    stationT.forEach((st, i) => { if (progress >= st - 0.06) hop = i; });
    hops.forEach((li, i) => { li.classList.toggle('on', i === hop); li.classList.toggle('done', i < hop); });
    msEl.textContent = Math.round(progress * 142);
    hud.classList.toggle('show', progress > stationT[0] + 0.04);

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  tmp.copy(curve.getPointAt(0.05));
  requestAnimationFrame(frame);

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
}
