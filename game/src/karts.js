// The eight Lantern Bay karts: low-poly bodies, drivers, spinning wheels,
// boost flames, drift smoke and the bubble shield — all built from primitives.
import * as THREE from 'three';

export const DRIVERS = [
  { name: 'You',        colour: 0xff8c1a, helmet: 0xffd76a, skill: 1.0 },
  { name: 'Mira',       colour: 0xe63b6e, helmet: 0xffffff, skill: 0.995 },
  { name: 'Tomas',      colour: 0x2e9be6, helmet: 0x173a5e, skill: 0.985 },
  { name: 'Pip',        colour: 0x37c978, helmet: 0xfff3d6, skill: 0.975 },
  { name: 'Odile',      colour: 0x8a5cf6, helmet: 0x2a1e5e, skill: 0.965 },
  { name: 'Bram',       colour: 0xf2c230, helmet: 0x8a3b12, skill: 0.955 },
  { name: 'Suki',       colour: 0x2ed3c6, helmet: 0xe63b6e, skill: 0.945 },
  { name: 'Old Fen',    colour: 0xb8c4d6, helmet: 0x5468a8, skill: 0.935 },
];

const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.12, ...opts });

function roundedBox(w, h, d, color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.castShadow = true;
  return m;
}

export function buildKart(driver) {
  const kart = new THREE.Group();
  const body = new THREE.Group();
  kart.add(body);

  const floor = roundedBox(1.7, 0.32, 2.9, driver.colour);
  floor.position.y = 0.42;
  body.add(floor);
  const nose = roundedBox(1.25, 0.42, 1.15, driver.colour);
  nose.position.set(0, 0.62, 1.05);
  nose.rotation.x = -0.1;
  body.add(nose);
  const stripe = roundedBox(0.44, 0.1, 2.6, 0xfff3d6);
  stripe.position.set(0, 0.62, 0.35);
  body.add(stripe);
  const seat = roundedBox(1.05, 0.95, 0.34, 0x2c2c3a);
  seat.position.set(0, 0.95, -0.78);
  seat.rotation.x = 0.18;
  body.add(seat);
  for (const side of [-1, 1]) {
    const pod = roundedBox(0.42, 0.5, 1.5, driver.colour);
    pod.position.set(side * 0.92, 0.55, -0.25);
    body.add(pod);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.55, 8), mat(0x9aa3b8, { metalness: 0.7, roughness: 0.3 }));
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * 0.42, 0.52, -1.6);
    body.add(pipe);
  }
  // rear wing on two struts, with the driver's number disc
  const wing = roundedBox(1.9, 0.12, 0.62, driver.colour);
  wing.position.set(0, 1.28, -1.42);
  wing.rotation.x = 0.22;
  body.add(wing);
  for (const side of [-1, 1]) {
    const strut = roundedBox(0.12, 0.62, 0.12, 0x2c2c3a);
    strut.position.set(side * 0.6, 0.95, -1.42);
    body.add(strut);
  }
  // steering wheel the driver actually holds
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 18), mat(0x2c2c3a));
  wheel.position.set(0, 1.02, 0.28);
  wheel.rotation.x = -0.7;
  body.add(wheel);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 6), mat(0x555c6e));
  column.position.set(0, 0.85, 0.45);
  column.rotation.x = 0.7;
  body.add(column);

  // driver: suit torso, arms to the wheel, helmet with visor
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.42, 4, 10), mat(driver.colour));
  torso.position.set(0, 1.08, -0.42);
  torso.castShadow = true;
  body.add(torso);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.5, 3, 8), mat(driver.colour));
    arm.position.set(side * 0.34, 1.12, -0.05);
    arm.rotation.x = 1.15;
    arm.rotation.z = side * -0.35;
    body.add(arm);
  }
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 14),
    mat(driver.helmet, { roughness: 0.25, metalness: 0.2 }));
  helmet.position.set(0, 1.66, -0.4);
  helmet.castShadow = true;
  body.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.345, 16, 10, -0.75, 1.5, 1.15, 0.62),
    mat(0x14202e, { roughness: 0.12, metalness: 0.55 }));
  visor.position.copy(helmet.position);
  visor.rotation.y = Math.PI / 2;
  body.add(visor);
  const crest = roundedBox(0.1, 0.22, 0.62, driver.colour);
  crest.position.set(0, 2.02, -0.42);
  body.add(crest);
  // little paper lantern swinging on a pole behind the seat
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 6), mat(0x4a3220));
  pole.position.set(0.62, 1.25, -1.05);
  pole.rotation.z = -0.24;
  body.add(pole);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10),
    mat(0xffb84d, { emissive: 0xff8c1a, emissiveIntensity: 1.5 }));
  lantern.scale.y = 1.15;
  lantern.position.set(0.78, 1.82, -1.05);
  body.add(lantern);

  // wheels with hub caps; front pair steers
  const wheels = [];
  const tyreGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
  const tyreMat = mat(0x1c1c24, { roughness: 0.92 });
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.37, 10);
  for (const [x, z, front] of [[-0.88, 0.95, 1], [0.88, 0.95, 1], [-0.92, -0.95, 0], [0.92, -0.95, 0]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.42, z);
    const tyre = new THREE.Mesh(tyreGeo, tyreMat);
    tyre.rotation.z = Math.PI / 2;
    tyre.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, mat(0xf2c230, { metalness: 0.5, roughness: 0.35 }));
    hub.rotation.z = Math.PI / 2;
    pivot.add(tyre, hub);
    body.add(pivot);
    wheels.push({ pivot, tyre, hub, front: !!front });
  }

  // boost flames (hidden until boosting) and the bubble shield shell
  const flames = [];
  for (const side of [-1, 1]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.5, 10),
      new THREE.MeshBasicMaterial({ color: 0xffa63d, transparent: true, opacity: 0.9 }));
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(side * 0.42, 0.52, -2.45);
    flame.visible = false;
    body.add(flame);
    flames.push(flame);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.0, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.95 }));
    core.rotation.x = -Math.PI / 2;
    core.position.set(side * 0.42, 0.52, -2.3);
    core.visible = false;
    body.add(core);
    flames.push(core);
  }
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.75, 20, 14),
    new THREE.MeshStandardMaterial({
      color: 0x7ad0ff, transparent: true, opacity: 0.28,
      roughness: 0.1, metalness: 0.1, emissive: 0x2e9be6, emissiveIntensity: 0.5,
      depthWrite: false,
    }));
  shield.position.y = 0.95;
  shield.visible = false;
  kart.add(shield);

  // name sprite floating over rival karts so positions read at a glance
  const label = makeNameSprite(driver.name, driver.colour);
  label.position.y = 2.85;
  kart.add(label);

  return { group: kart, body, wheels, flames, shield, lantern, label, wheel };
}

function makeNameSprite(name, colour) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,16,52,.72)';
  const r = 30;
  g.beginPath();
  g.roundRect(28, 8, 200, 54, r);
  g.fill();
  g.fillStyle = '#' + colour.toString(16).padStart(6, '0');
  g.beginPath(); g.arc(58, 35, 13, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff8ec';
  g.font = '800 30px "Trebuchet MS", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 140, 37);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(2.35, 0.66, 1);
  return sprite;
}

// Drift smoke + boost sparks: one pooled particle system for every kart.
export class Particles {
  constructor(scene, count = 420) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.55, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    for (let i = 0; i < count; i++) this.pos[i * 3 + 1] = -50;
  }

  puff(p, colour, spread = 1.4, up = 1.6) {
    const i = this.head;
    this.head = (this.head + 1) % this.count;
    this.pos.set([p.x, p.y, p.z], i * 3);
    this.vel.set([(Math.random() - 0.5) * spread, Math.random() * up, (Math.random() - 0.5) * spread], i * 3);
    const c = new THREE.Color(colour);
    this.col.set([c.r, c.g, c.b], i * 3);
    this.life[i] = 0.55 + Math.random() * 0.4;
  }

  update(dt) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = i * 3;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      this.vel[k + 1] += 1.1 * dt;
      if (this.life[i] <= 0) this.pos[k + 1] = -50;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
