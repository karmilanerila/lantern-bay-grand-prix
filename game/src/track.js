// Lantern Bay circuit: a closed coastal spline, its road ribbon, kerbs,
// lanterns, lighthouse, grandstand, start gantry and the sandbar shortcut.
import * as THREE from 'three';

export const ROAD_HALF = 7;          // half the drivable width, metres
export const WALL = 1.42;            // lateral clamp, in road-half units
const SAMPLES = 720;

// Control points of one lap: start straight, lighthouse sweep, harbour
// hairpin, cliff esses, pier straight, final lantern bend.
const CONTROL = [
  [0, -120], [46, -118], [86, -100], [104, -64], [96, -22], [66, 2],
  [70, 44], [104, 72], [118, 112], [88, 142], [40, 138], [8, 108],
  [-16, 128], [-58, 140], [-98, 118], [-112, 74], [-88, 38], [-96, -6],
  [-118, -44], [-104, -92], [-58, -116], [-24, -122],
];

export class Circuit {
  constructor() {
    const pts = CONTROL.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.55);
    this.length = this.curve.getLength();
    this.frames = [];
    for (let i = 0; i < SAMPLES; i++) {
      const u = i / SAMPLES;
      const p = this.curve.getPointAt(u);
      const t = this.curve.getTangentAt(u).setY(0).normalize();
      const n = new THREE.Vector3(-t.z, 0, t.x); // left normal
      // gentle elevation: climb to the lighthouse, dip at the harbour
      p.y = 2.6 * Math.sin(u * Math.PI * 2 + 0.7) + 1.4 * Math.sin(u * Math.PI * 6);
      this.frames.push({ p, t, n, u });
    }
    // curvature per sample, for AI braking and drift hints
    for (let i = 0; i < SAMPLES; i++) {
      const a = this.frames[(i + SAMPLES - 6) % SAMPLES].t;
      const b = this.frames[(i + 6) % SAMPLES].t;
      this.frames[i].curve = a.angleTo(b);
    }
  }

  frameAt(s) {
    const wrapped = ((s % this.length) + this.length) % this.length;
    const f = (wrapped / this.length) * SAMPLES;
    const i = Math.floor(f) % SAMPLES;
    const j = (i + 1) % SAMPLES;
    const k = f - Math.floor(f);
    const A = this.frames[i], B = this.frames[j];
    return {
      p: A.p.clone().lerp(B.p, k),
      t: A.t.clone().lerp(B.t, k).normalize(),
      n: A.n.clone().lerp(B.n, k).normalize(),
      curve: A.curve + (B.curve - A.curve) * k,
      u: wrapped / this.length,
    };
  }

  // World position for a kart at arc-length s and lateral lane (-1..1 road).
  place(s, lane, lift = 0) {
    const f = this.frameAt(s);
    return f.p.clone().addScaledVector(f.n, lane * ROAD_HALF).add(new THREE.Vector3(0, lift, 0));
  }

  headingAt(s) {
    const f = this.frameAt(s);
    return Math.atan2(f.t.x, f.t.z);
  }

  // The sandbar shortcut: a firm pale strip inside the harbour hairpin.
  // Riding it (lane beyond the kerb, inside the window) skips the slow
  // off-road drag and feeds a boost pad at its exit.
  shortcutWindow(s) {
    const u = (((s % this.length) + this.length) % this.length) / this.length;
    return u > 0.315 && u < 0.395;
  }
}

function ribbon(circuit, inner, outer, y, material, uvScale = 1) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const f = circuit.frames[i % SAMPLES];
    const a = f.p.clone().addScaledVector(f.n, inner);
    const b = f.p.clone().addScaledVector(f.n, outer);
    pos.push(a.x, a.y + y, a.z, b.x, b.y + y, b.z);
    const v = (i / SAMPLES) * circuit.length / 8 * uvScale;
    uv.push(0, v, 1, v);
    if (i < SAMPLES) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

function canvasTexture(draw, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export function asphaltTexture() {
  return canvasTexture((g, w, h) => {
    g.fillStyle = '#3d4152'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${140 + Math.random() * 70},${145 + Math.random() * 70},${170 + Math.random() * 60},${Math.random() * 0.16})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.fillStyle = 'rgba(255,248,220,.92)';
    g.fillRect(6, 0, 5, h); g.fillRect(w - 11, 0, 5, h);      // edge lines
    g.fillRect(w / 2 - 3, 14, 6, 92);                          // centre dash
  });
}

export function kerbTexture() {
  return canvasTexture((g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#f4f0e6' : '#d8402e';
      g.fillRect(0, (h / 8) * i, w, h / 8);
    }
  }, 64, 256);
}

export function checkerTexture() {
  return canvasTexture((g, w, h) => {
    const s = w / 8;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? '#15151c' : '#f6f2e8';
      g.fillRect(x * s, y * s, s, s);
    }
  });
}

export function bannerTexture(text, sub) {
  const tex = canvasTexture((g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2a1e5e'); grad.addColorStop(1, '#57255e');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffd76a'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#ffd76a';
    g.font = '900 92px "Trebuchet MS", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 - 34);
    g.fillStyle = '#fff3d6';
    g.font = '700 44px "Trebuchet MS", sans-serif';
    g.fillText(sub, w / 2, h / 2 + 58);
    for (const x of [70, w - 70]) {
      g.beginPath(); g.arc(x, h / 2, 34, 0, Math.PI * 2);
      g.fillStyle = '#ffb84d'; g.fill();
      g.strokeStyle = '#8a3b12'; g.lineWidth = 5; g.stroke();
    }
  }, 1024, 256);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opts });

export function buildScenery(scene, circuit) {
  const group = new THREE.Group();
  scene.add(group);

  // Sea, island grass and the pale sand ring the road sits on.
  const sea = new THREE.Mesh(new THREE.CircleGeometry(560, 48),
    mat(0x1d4e6e, { roughness: 0.35, metalness: 0.25 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -2.4;
  group.add(sea);
  const island = new THREE.Mesh(new THREE.CircleGeometry(202, 56), mat(0x3f7a4a));
  island.rotation.x = -Math.PI / 2; island.position.y = -0.5;
  group.add(island);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(224, 56), mat(0xd9bd8a));
  sand.rotation.x = -Math.PI / 2; sand.position.y = -0.85;
  group.add(sand);

  // Road, kerbs and grass aprons that follow the elevation.
  const road = ribbon(circuit, -ROAD_HALF, ROAD_HALF, 0,
    new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.94 }));
  road.receiveShadow = true;
  group.add(road);
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTexture(), roughness: 0.8 });
  group.add(ribbon(circuit, ROAD_HALF, ROAD_HALF + 1.15, 0.03, kerbMat));
  group.add(ribbon(circuit, -ROAD_HALF - 1.15, -ROAD_HALF, 0.03, kerbMat));
  const apron = mat(0x4c8a52);
  group.add(ribbon(circuit, ROAD_HALF + 1.15, ROAD_HALF + 6.5, -0.06, apron));
  group.add(ribbon(circuit, -ROAD_HALF - 6.5, -ROAD_HALF - 1.15, -0.06, apron));

  // Sandbar shortcut strip inside the hairpin: pale, firm, signposted.
  const stripMat = mat(0xe8cf9e, { roughness: 1 });
  const strip = [];
  for (let i = 0; i <= 90; i++) {
    const u = 0.315 + (0.395 - 0.315) * (i / 90);
    const f = circuit.frames[Math.floor(u * SAMPLES) % SAMPLES];
    strip.push(f);
  }
  const pos = [], idx = [];
  strip.forEach((f, i) => {
    const a = f.p.clone().addScaledVector(f.n, ROAD_HALF + 1.2);
    const b = f.p.clone().addScaledVector(f.n, ROAD_HALF + 5.6);
    pos.push(a.x, a.y + 0.05, a.z, b.x, b.y + 0.05, b.z);
    if (i < strip.length - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setIndex(idx); sg.computeVertexNormals();
  group.add(new THREE.Mesh(sg, stripMat));

  // Finish line + grid slots painted across the start straight.
  const start = circuit.frameAt(0);
  const finish = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 4.6),
    new THREE.MeshBasicMaterial({ map: checkerTexture() }));
  finish.rotation.x = -Math.PI / 2;
  finish.rotation.z = -circuit.headingAt(0);
  finish.position.copy(start.p).y += 0.04;
  group.add(finish);
  for (let row = 0; row < 4; row++) for (const lane of [-0.42, 0.42]) {
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 4.4),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
    slot.rotation.x = -Math.PI / 2;
    const s = -7 - row * 7.5;
    slot.rotation.z = -circuit.headingAt(s);
    slot.position.copy(circuit.place(s, lane, 0.035));
    group.add(slot);
  }

  buildGantry(group, circuit);
  buildLanterns(group, circuit);
  buildTreesAndRocks(group, circuit);
  buildLighthouse(group, circuit);
  buildGrandstand(group, circuit);
  buildBoats(group);
  return group;
}

function buildGantry(group, circuit) {
  const f = circuit.frameAt(0);
  const gantry = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.42, 0.52, 9.5, 10);
  const postMat = mat(0x8a3b12);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.copy(f.p).addScaledVector(f.n, side * (ROAD_HALF + 2.2));
    post.position.y += 4.4;
    post.castShadow = true;
    gantry.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12),
      mat(0xffb84d, { emissive: 0xff8c1a, emissiveIntensity: 1.6 }));
    lamp.position.copy(post.position); lamp.position.y += 5.3;
    gantry.add(lamp);
  }
  const banner = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF * 2 + 5.4, 3.1, 0.35),
    [mat(0x2a1e5e), mat(0x2a1e5e), mat(0x2a1e5e), mat(0x2a1e5e),
     new THREE.MeshStandardMaterial({ map: bannerTexture('🏮 LANTERN BAY', 'GRAND PRIX · FINISH · 3 LAPS'), roughness: 0.6 }),
     new THREE.MeshStandardMaterial({ map: bannerTexture('🏮 LANTERN BAY', 'GRAND PRIX · FINISH · 3 LAPS'), roughness: 0.6 })]);
  banner.position.copy(f.p); banner.position.y += 8.1;
  banner.rotation.y = circuit.headingAt(0);
  banner.castShadow = true;
  gantry.add(banner);
  // start lights hanging under the banner
  for (let i = 0; i < 3; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
      mat(0x331111, { emissive: 0x000000 }));
    bulb.position.copy(f.p).addScaledVector(f.n, (i - 1) * 1.7);
    bulb.position.y += 6.2;
    bulb.name = 'start-light-' + i;
    gantry.add(bulb);
  }
  group.add(gantry);
  group.userData.startLights = gantry.children.filter((c) => c.name.startsWith('start-light'));
}

function buildLanterns(group, circuit) {
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 4.6, 6);
  const poleMat = mat(0x4a3220);
  const glowGeo = new THREE.SphereGeometry(0.52, 12, 10);
  const colours = [0xffb84d, 0xff7a59, 0xffd76a, 0xff9ecb];
  let k = 0;
  for (let s = 14; s < circuit.length; s += 26, k++) {
    const side = k % 2 ? 1 : -1;
    const base = circuit.place(s, side * 1.38);
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.copy(base); pole.position.y += 2.1;
    group.add(pole);
    const c = colours[k % colours.length];
    const glow = new THREE.Mesh(glowGeo,
      mat(c, { emissive: c, emissiveIntensity: 1.35, roughness: 0.4 }));
    glow.scale.y = 1.18;
    glow.position.copy(base); glow.position.y += 4.65;
    group.add(glow);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.4, 8), mat(0x8a3b12));
    cap.position.copy(glow.position); cap.position.y += 0.72;
    group.add(cap);
  }
  // festoon strings over the start straight
  for (const s of [22, 48, 74]) {
    const a = circuit.place(s, -1.5, 6.4), b = circuit.place(s, 1.5, 6.4);
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * 1.5;
      const c = colours[i % colours.length];
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
        mat(c, { emissive: c, emissiveIntensity: 1.5 }));
      bulb.position.copy(p);
      group.add(bulb);
    }
  }
}

function buildTreesAndRocks(group, circuit) {
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.6, 7);
  const trunkMat = mat(0x6b4423);
  const leafMats = [mat(0x2e6b3e), mat(0x3c8450), mat(0x2a5d46)];
  const rockMat = mat(0x8d8fa3, { flatShading: true });
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 150; i++) {
    const s = rand() * circuit.length;
    const side = rand() > 0.5 ? 1 : -1;
    const lane = side * (1.9 + rand() * 3.4);
    const base = circuit.place(s, lane);
    if (Math.hypot(base.x, base.z) > 205) continue;
    base.y -= 0.4;
    if (rand() > 0.24) {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.copy(base); trunk.position.y += 1.2;
      group.add(trunk);
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(1.9 + rand() * 1.3, 4.6 + rand() * 2.4, 8),
        leafMats[i % 3]);
      leaf.position.copy(base); leaf.position.y += 4.6;
      leaf.castShadow = true;
      group.add(leaf);
    } else {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + rand() * 1.6), rockMat);
      rock.position.copy(base); rock.position.y += 0.5;
      rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      group.add(rock);
    }
  }
}

function buildLighthouse(group, circuit) {
  const base = circuit.place(circuit.length * 0.155, -2.6);
  const tower = new THREE.Group();
  const bands = [0xf6f2e8, 0xd8402e, 0xf6f2e8, 0xd8402e, 0xf6f2e8];
  bands.forEach((c, i) => {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.5 - i * 0.28, 2.8 - i * 0.28, 4.4, 14), mat(c));
    seg.position.y = 2.2 + i * 4.4;
    seg.castShadow = true;
    tower.add(seg);
  });
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.2, 12),
    mat(0xffe29a, { emissive: 0xffc94d, emissiveIntensity: 1.8 }));
  lampRoom.position.y = 23.2;
  tower.add(lampRoom);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.2, 12), mat(0x2a1e5e));
  roof.position.y = 25.4;
  tower.add(roof);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(4.5, 42, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.z = Math.PI / 2;
  beam.position.set(21, 23.2, 0);
  const beamPivot = new THREE.Group();
  beamPivot.add(beam);
  tower.add(beamPivot);
  tower.position.copy(base); tower.position.y -= 0.5;
  group.add(tower);
  group.userData.beamPivot = beamPivot;
}

function buildGrandstand(group, circuit) {
  const s = circuit.length * 0.028;
  const base = circuit.place(s, 2.7);
  const stand = new THREE.Group();
  for (let row = 0; row < 5; row++) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(34, 1.1, 2.6), mat(row % 2 ? 0x5468a8 : 0x46598f));
    bench.position.set(0, 1 + row * 1.25, row * 2.4);
    stand.add(bench);
    for (let i = 0; i < 26; i++) {
      const fan = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 7),
        mat([0xffd76a, 0xff7a59, 0x7ad0ff, 0xff9ecb, 0xa8e063][(i + row) % 5]));
      fan.position.set(-16 + i * 1.28, 2 + row * 1.25, row * 2.4);
      stand.add(fan);
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(37, 0.5, 15), mat(0xd8402e));
  roof.position.set(0, 9.6, 4.6); roof.rotation.x = 0.16;
  stand.add(roof);
  for (const x of [-17, 17]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 9.6, 8), mat(0x8a3b12));
    leg.position.set(x, 4.8, 4.6);
    stand.add(leg);
  }
  stand.position.copy(base);
  stand.rotation.y = circuit.headingAt(s) + Math.PI;
  group.add(stand);
}

function buildBoats(group) {
  const hullMat = mat(0x8a4a2a);
  const sailMat = mat(0xfff3d6, { side: THREE.DoubleSide });
  for (const [x, z, ry] of [[-250, -60, 0.7], [265, 40, -0.9], [60, -275, 2.4], [-120, 262, 1.8]]) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 0.7, 7, 8), hullMat);
    hull.rotation.z = Math.PI / 2;
    boat.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.5, 6), mat(0x4a3220));
    mast.position.y = 3.6;
    boat.add(mast);
    const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 6.4), new THREE.Vector2(3.6, 0.4)]);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
    sail.position.y = 0.6;
    boat.add(sail);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8),
      mat(0xffb84d, { emissive: 0xff8c1a, emissiveIntensity: 1.7 }));
    lantern.position.y = 7.6;
    boat.add(lantern);
    boat.position.set(x, -1.9, z);
    boat.rotation.y = ry;
    group.add(boat);
  }
}
