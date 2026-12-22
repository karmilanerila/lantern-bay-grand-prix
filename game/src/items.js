// Lantern item boxes and the five comeback items they hand out:
// Lantern Boost, Bubble Shield, Ink Slick, Homing Firefly, Starfruit Surge.
import * as THREE from 'three';

export const ITEMS = {
  boost:    { glyph: '🏮', label: 'LANTERN BOOST' },
  shield:   { glyph: '🫧', label: 'BUBBLE SHIELD' },
  slick:    { glyph: '🖤', label: 'INK SLICK' },
  firefly:  { glyph: '✨', label: 'HOMING FIREFLY' },
  starfruit:{ glyph: '⭐', label: 'STARFRUIT SURGE' },
};

// Comeback weighting: the further back you are, the stronger the draw.
export function drawItem(position, fieldSize) {
  const back = (position - 1) / Math.max(1, fieldSize - 1); // 0 leader, 1 last
  const table = [
    ['boost', 34 - back * 6],
    ['shield', 26 - back * 8],
    ['slick', 22 - back * 14],
    ['firefly', 12 + back * 16],
    ['starfruit', back > 0.45 ? 4 + back * 14 : 0],
  ];
  let total = 0;
  for (const [, w] of table) total += Math.max(0, w);
  let roll = Math.random() * total;
  for (const [id, w] of table) {
    roll -= Math.max(0, w);
    if (roll <= 0) return id;
  }
  return 'boost';
}

function boxTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffe29a'); grad.addColorStop(1, '#ff9a3d');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#8a3b12'; g.lineWidth = 8; g.strokeRect(6, 6, 116, 116);
  g.fillStyle = '#7a2c00';
  g.font = '900 82px "Trebuchet MS", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('?', 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Rows of spinning item boxes across the road, plus chevron boost pads.
export class ItemField {
  constructor(scene, circuit) {
    this.circuit = circuit;
    this.boxes = [];
    this.pads = [];
    this.slicks = [];
    this.fireflies = [];
    const tex = boxTexture();
    const boxMat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xff9a3d, emissiveIntensity: 0.55, emissiveMap: tex, roughness: 0.4,
    });
    const rows = [0.06, 0.19, 0.335, 0.47, 0.60, 0.73, 0.855, 0.975];
    for (const u of rows) {
      for (const lane of [-0.55, 0, 0.55]) {
        const s = u * circuit.length;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), boxMat);
        mesh.position.copy(circuit.place(s, lane, 1.15));
        mesh.castShadow = true;
        scene.add(mesh);
        this.boxes.push({ s, lane, mesh, taken: 0, phase: Math.random() * 6 });
      }
    }
    // boost pads on the racing line and at the sandbar shortcut exit
    const padTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#173a5e'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#ffd76a';
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(18, 96 - i * 34); g.lineTo(64, 62 - i * 34); g.lineTo(110, 96 - i * 34);
        g.lineTo(110, 112 - i * 34); g.lineTo(64, 78 - i * 34); g.lineTo(18, 112 - i * 34);
        g.closePath(); g.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    for (const [u, lane] of [[0.125, 0.2], [0.405, 1.22], [0.545, -0.25], [0.79, 0.15], [0.915, -0.2]]) {
      const s = u * circuit.length;
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.2),
        new THREE.MeshStandardMaterial({ map: padTex, emissive: 0xffc94d, emissiveIntensity: 0.35, emissiveMap: padTex }));
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = -circuit.headingAt(s);
      pad.position.copy(circuit.place(s, lane, 0.05));
      scene.add(pad);
      this.pads.push({ s, lane, mesh: pad });
    }
    this.scene = scene;
  }

  update(dt, time) {
    for (const b of this.boxes) {
      if (b.taken > 0) {
        b.taken -= dt;
        b.mesh.visible = b.taken <= 0;
        continue;
      }
      b.mesh.visible = true;
      b.mesh.rotation.y += dt * 2.4;
      b.mesh.rotation.x = Math.sin(time * 2 + b.phase) * 0.18;
      b.mesh.position.y = this.circuit.place(b.s, b.lane, 1.15).y + Math.sin(time * 3 + b.phase) * 0.16;
    }
    for (const f of this.fireflies) {
      f.mesh.position.copy(f.pos);
      f.mesh.rotation.y += dt * 9;
      const glow = 1 + Math.sin(time * 18) * 0.25;
      f.mesh.scale.setScalar(glow);
    }
  }

  // Returns true when a kart scoops a box this frame.
  collect(kart) {
    for (const b of this.boxes) {
      if (b.taken > 0) continue;
      let ds = Math.abs(((kart.s - b.s) % this.circuit.length + this.circuit.length * 1.5) % this.circuit.length - this.circuit.length / 2);
      if (ds < 2.6 && Math.abs(kart.lane - b.lane) < 0.34) {
        b.taken = 6;
        b.mesh.visible = false;
        return true;
      }
    }
    return false;
  }

  onPad(kart) {
    for (const p of this.pads) {
      let ds = Math.abs(((kart.s - p.s) % this.circuit.length + this.circuit.length * 1.5) % this.circuit.length - this.circuit.length / 2);
      if (ds < 3.2 && Math.abs(kart.lane - p.lane) < 0.42) return true;
    }
    return false;
  }

  dropSlick(kart) {
    const s = kart.s - 4;
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1.7, 18),
      new THREE.MeshStandardMaterial({ color: 0x14141f, roughness: 0.15, metalness: 0.4 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(this.circuit.place(s, kart.lane, 0.045));
    this.scene.add(mesh);
    this.slicks.push({ s, lane: kart.lane, mesh, life: 24, owner: kart });
  }

  slickHit(kart) {
    for (const sl of this.slicks) {
      if (sl.owner === kart && sl.life > 23) continue;
      let ds = Math.abs(((kart.s - sl.s) % this.circuit.length + this.circuit.length * 1.5) % this.circuit.length - this.circuit.length / 2);
      if (ds < 2.2 && Math.abs(kart.lane - sl.lane) < 0.36) return sl;
    }
    return null;
  }

  launchFirefly(from, target) {
    const mesh = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc94d, transparent: true, opacity: 0.4, depthWrite: false }));
    mesh.add(core, halo);
    mesh.position.copy(from.pos).y += 1.2;
    this.scene.add(mesh);
    this.fireflies.push({ from, target, mesh, pos: mesh.position.clone(), speed: 46, life: 9 });
  }

  // Advance homing fireflies; onHit(target) fires once per catch.
  stepFireflies(dt, onHit) {
    for (let i = this.fireflies.length - 1; i >= 0; i--) {
      const f = this.fireflies[i];
      f.life -= dt;
      const goal = f.target.pos.clone(); goal.y += 1.1;
      const to = goal.sub(f.pos);
      const dist = to.length();
      if (dist < 1.9 || f.life <= 0) {
        if (dist < 2.6) onHit(f.target, f.from);
        this.scene.remove(f.mesh);
        this.fireflies.splice(i, 1);
        continue;
      }
      f.pos.addScaledVector(to.normalize(), Math.min(dist, f.speed * dt));
      f.speed += 14 * dt;
    }
  }

  ageSlicks(dt) {
    for (let i = this.slicks.length - 1; i >= 0; i--) {
      this.slicks[i].life -= dt;
      if (this.slicks[i].life <= 0) {
        this.scene.remove(this.slicks[i].mesh);
        this.slicks.splice(i, 1);
      }
    }
  }
}
