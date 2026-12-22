// Race simulation in track coordinates (arc-length s + lateral lane):
// player driving with drift-boost, seven AI rivals with racing lines and
// item use, lap/position bookkeeping and every item effect.
import * as THREE from 'three';
import { DRIVERS, buildKart } from './karts.js';
import { drawItem } from './items.js';
import { WALL } from './track.js';

export const LAPS = 3;
const TOP_SPEED = 41;        // m/s on the straight
const BOOST_SPEED = 55;

export class Race {
  constructor(scene, circuit, items, particles, sound, hud) {
    this.scene = scene;
    this.circuit = circuit;
    this.items = items;
    this.particles = particles;
    this.sound = sound;
    this.hud = hud;
    this.laps = LAPS;
    this.karts = DRIVERS.map((driver, i) => {
      const view = buildKart(driver);
      scene.add(view.group);
      return {
        driver, view, isPlayer: i === 0,
        s: 0, lane: 0, laneVel: 0, speed: 0, lap: 1, progress: 0,
        position: i + 1, finished: false, finishTime: 0,
        item: null, roulette: 0, boost: 0, shield: 0, star: 0,
        spin: 0, drift: 0, driftCharge: 0, steerVis: 0, yawExtra: 0,
        aiLane: 0, aiThink: Math.random(), aiItemTimer: 0,
        pos: new THREE.Vector3(), bestLap: Infinity, lapStart: 0,
      };
    });
    this.player = this.karts[0];
    this.order = [...this.karts];
    this.reset();
  }

  reset() {
    this.clock = 0;
    this.phase = 'title';       // title | countdown | racing | finished
    this.countdown = 0;
    // starting grid: two columns behind the line, player at the back-left
    // so the whole field is there to overtake
    const gridOrder = [1, 2, 3, 4, 5, 6, 7, 0];
    gridOrder.forEach((kartIndex, slot) => {
      const k = this.karts[kartIndex];
      const row = Math.floor(slot / 2);
      k.s = -8 - row * 8;
      k.lane = slot % 2 ? 0.42 : -0.42;
      k.laneVel = 0; k.speed = 0; k.lap = 1; k.progress = k.s;
      k.finished = false; k.finishTime = 0;
      k.item = null; k.roulette = 0; k.boost = 0; k.shield = 0; k.star = 0;
      k.spin = 0; k.drift = 0; k.driftCharge = 0; k.yawExtra = 0;
      k.bestLap = Infinity; k.lapStart = 0;
      k.view.label.visible = !k.isPlayer;
      this.syncKart(k, 0);
    });
    this.rank();
  }

  startCountdown() {
    this.reset();
    this.phase = 'countdown';
    this.countdown = 3.6;
    this.lastBeep = 4;
  }

  rank() {
    this.order = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    this.order.forEach((k, i) => { k.position = i + 1; });
  }

  useItem(k) {
    if (!k.item || k.roulette > 0 || k.spin > 0) return;
    const id = k.item;
    k.item = null;
    if (id === 'boost') {
      k.boost = Math.max(k.boost, 2.1);
      if (k.isPlayer) { this.sound.boost(); this.hud.showToast('🏮 LANTERN BOOST!', 1.4); }
    } else if (id === 'shield') {
      k.shield = 9;
      if (k.isPlayer) { this.sound.shieldUp(); this.hud.showToast('🫧 BUBBLE SHIELD UP', 1.4); }
    } else if (id === 'slick') {
      this.items.dropSlick(k);
      if (k.isPlayer) this.hud.showToast('🖤 INK SLICK DROPPED', 1.4);
    } else if (id === 'firefly') {
      const ahead = this.order.filter((o) => o !== k && !o.finished && o.progress > k.progress)
        .sort((a, b) => a.progress - b.progress)[0]
        || this.order.find((o) => o !== k && !o.finished);
      if (ahead) {
        this.items.launchFirefly(k, ahead);
        if (k.isPlayer) this.hud.showToast(`✨ FIREFLY AFTER ${ahead.driver.name.toUpperCase()}!`, 1.6);
      }
    } else if (id === 'starfruit') {
      k.star = 6.5;
      k.boost = Math.max(k.boost, 6.5);
      if (k.isPlayer) { this.sound.boost(); this.hud.showToast('⭐ STARFRUIT SURGE — UNTOUCHABLE!', 1.8); }
    }
  }

  hitKart(k, source) {
    if (k.star > 0) return;
    if (k.shield > 0) {
      k.shield = 0;
      if (k.isPlayer) { this.sound.shieldUp(); this.hud.showToast('🫧 SHIELD SAVED YOU!', 1.6); }
      return;
    }
    if (k.spin > 0) return;
    k.spin = 1.15;               // exactly one full spin, then control returns
    k.speed *= 0.32;
    k.drift = 0; k.driftCharge = 0;
    if (k.isPlayer) { this.sound.spinOut(); this.hud.showToast('💫 SPUN OUT!', 1.6); }
    else if (source && source.isPlayer) this.hud.showToast(`💫 ${k.driver.name.toUpperCase()} SPUN OUT!`, 1.6);
  }

  update(dt, input) {
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown - 0.6);
      if (n !== this.lastBeep && n >= 0) {
        this.lastBeep = n;
        this.sound.countBeep(n === 0);
        this.hud.setCount(n === 0 ? 'GO!' : String(n));
      }
      if (this.countdown <= 0) {
        this.phase = 'racing';
        this.hud.setCount('');
        this.hud.showToast('🏁 GO GO GO!', 1.2);
      }
      // revving on the grid: tiny shake, wheels still
      for (const k of this.karts) this.syncKart(k, dt);
      return;
    }
    if (this.phase !== 'racing' && this.phase !== 'finished') {
      for (const k of this.karts) this.syncKart(k, dt);
      return;
    }
    this.clock += dt;
    for (const k of this.karts) {
      if (k.isPlayer && this.phase === 'racing') this.drivePlayer(k, dt, input);
      else this.driveAI(k, dt);
      this.stepKart(k, dt);
    }
    this.items.stepFireflies(dt, (target, from) => this.hitKart(target, from));
    this.items.ageSlicks(dt);
    this.rank();
    if (this.player.finished && this.phase === 'racing') {
      this.phase = 'finished';
      this.sound.fanfare();
    }
  }

  drivePlayer(k, dt, input) {
    const offRoad = Math.abs(k.lane) > 1 && !(this.circuit.shortcutWindow(k.s) && k.lane > 1);
    const top = (k.boost > 0 ? BOOST_SPEED : TOP_SPEED) * (offRoad ? 0.52 : 1);
    if (k.spin > 0) {
      k.speed = Math.max(6, k.speed - 26 * dt);
    } else if (input.throttle) {
      k.speed += (top - k.speed) * Math.min(1, dt * (k.boost > 0 ? 1.5 : 0.62));
    } else if (input.brake) {
      k.speed = Math.max(-9, k.speed - 34 * dt);
    } else {
      k.speed -= k.speed * 0.35 * dt + 1.6 * dt;
      if (k.speed < 0) k.speed = 0;
    }
    if (offRoad && k.boost <= 0) k.speed = Math.min(k.speed, TOP_SPEED * 0.55);

    const steer = input.steer;   // -1 left .. 1 right
    k.steerVis += (steer - k.steerVis) * Math.min(1, dt * 10);
    const grip = 2.5 - Math.min(1.1, Math.abs(k.speed) / 60);
    if (input.drift && Math.abs(steer) > 0.25 && k.speed > 17 && k.spin <= 0) {
      if (k.drift === 0) k.drift = Math.sign(steer);
      k.driftCharge = Math.min(1.6, k.driftCharge + dt);
      k.speed -= 3.2 * dt;
      const rear = k.pos.clone(); rear.y += 0.3;
      this.particles.puff(rear, k.driftCharge > 0.85 ? 0xffc94d : 0xe8e4da, 2.2, 1.2);
    } else if (k.drift !== 0) {
      if (k.driftCharge > 0.85) {
        k.boost = Math.max(k.boost, 1.5);
        this.sound.boost();
        this.hud.showToast('🔥 DRIFT BOOST!', 1.1);
      } else if (k.driftCharge > 0.4) {
        k.boost = Math.max(k.boost, 0.8);
        this.sound.boost();
      }
      k.drift = 0; k.driftCharge = 0;
    }
    const laneRate = steer * grip * (k.drift ? 0.62 : 1) * (k.spin > 0 ? 0.15 : 1);
    k.laneVel += (laneRate - k.laneVel) * Math.min(1, dt * 7);
    if (input.useItem) this.useItem(k);
  }

  driveAI(k, dt) {
    const ahead = this.circuit.frameAt(k.s + 26 + k.speed * 0.55);
    const bend = Math.min(1, ahead.curve * 3.4);
    // rubber-banding keeps the pack honest but beatable
    const gap = this.player.progress - k.progress;
    const band = THREE.MathUtils.clamp(gap / 420, -0.045, 0.05);
    let top = TOP_SPEED * k.driver.skill * (1 + band) * (1 - bend * 0.34);
    if (k.boost > 0) top = BOOST_SPEED * 0.96;
    if (Math.abs(k.lane) > 1) top *= 0.55;
    if (k.spin > 0) k.speed = Math.max(6, k.speed - 26 * dt);
    else k.speed += (top - k.speed) * Math.min(1, dt * (k.speed < top ? 0.55 : 1.6));

    k.aiThink -= dt;
    if (k.aiThink <= 0) {
      k.aiThink = 0.7 + Math.random() * 0.9;
      // racing line: swing wide before a bend, clip the apex inside it,
      // and take the sandbar shortcut when it lines up
      const u = (((k.s % this.circuit.length) + this.circuit.length) % this.circuit.length) / this.circuit.length;
      if (u > 0.29 && u < 0.33 && Math.random() < 0.55) k.aiLane = 1.24;
      else k.aiLane = THREE.MathUtils.clamp(-Math.sign(ahead.n.x) * bend * 0.55 + (Math.random() - 0.5) * 0.9, -0.8, 0.8);
      // avoid the kart directly ahead
      for (const o of this.karts) {
        if (o === k) continue;
        const ds = o.progress - k.progress;
        if (ds > 0 && ds < 13 && Math.abs(o.lane - k.aiLane) < 0.4) {
          k.aiLane = THREE.MathUtils.clamp(k.aiLane + (k.aiLane >= o.lane ? 0.55 : -0.55), -0.85, 0.85);
        }
      }
    }
    const want = THREE.MathUtils.clamp((k.aiLane - k.lane) * 1.6, -1.5, 1.5);
    k.laneVel += (want - k.laneVel) * Math.min(1, dt * 3.2);
    k.steerVis += (THREE.MathUtils.clamp(want, -1, 1) - k.steerVis) * Math.min(1, dt * 6);
    if (bend > 0.55 && k.speed > 24 && Math.random() < dt * 2.2) {
      const rear = k.pos.clone(); rear.y += 0.3;
      this.particles.puff(rear, 0xe8e4da, 1.8, 1.0);
    }
    // rivals spend their items with a human-ish delay
    if (k.item && k.roulette <= 0) {
      k.aiItemTimer -= dt;
      if (k.aiItemTimer <= 0) this.useItem(k);
    }
  }

  stepKart(k, dt) {
    k.boost = Math.max(0, k.boost - dt);
    k.shield = Math.max(0, k.shield - dt);
    k.star = Math.max(0, k.star - dt);
    if (k.spin > 0) {
      k.spin -= dt;
      k.yawExtra = (1.15 - Math.max(0, k.spin)) / 1.15 * Math.PI * 2;
      if (k.spin <= 0) k.yawExtra = 0;
    }
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) {
        k.item = drawItem(k.position, this.karts.length);
        k.aiItemTimer = 1.2 + Math.random() * 2.6;
        if (k.isPlayer) this.sound.itemReady();
      }
    }
    const prevS = k.s;
    k.s += k.speed * dt;
    k.lane += k.laneVel * dt * (0.35 + Math.min(1, Math.abs(k.speed) / TOP_SPEED) * 0.85);
    if (Math.abs(k.lane) > WALL) {
      k.lane = Math.sign(k.lane) * WALL;
      if (Math.abs(k.laneVel) > 0.9) {
        k.speed *= 0.82;
        if (k.isPlayer) { this.sound.bump(); this.hud.showToast('🧱 BARRIER!', 0.9); }
        const p = k.pos.clone(); p.y += 0.6;
        this.particles.puff(p, 0xffd76a, 3, 2);
      }
      k.laneVel *= -0.35;
    }
    // lap crossing at the gantry (the grid sits at negative s, so the
    // first crossing of s=0 starts lap 1 rather than completing it)
    const len = this.circuit.length;
    if (prevS >= 0 && Math.floor(prevS / len) < Math.floor(k.s / len) && k.speed > 0) {
      const lapTime = this.clock - k.lapStart;
      if (lapTime > 5) k.bestLap = Math.min(k.bestLap, lapTime);
      k.lapStart = this.clock;
      if (k.s >= this.laps * len && !k.finished) {
        k.finished = true;
        k.finishTime = this.clock;
        if (k.isPlayer) this.hud.showToast('🏁 FINISH!', 2.6);
      } else if (k.isPlayer) {
        this.sound.lap();
        const lapNow = Math.floor(k.s / len) + 1;
        this.hud.showToast(lapNow === this.laps ? '🔔 FINAL LAP!' : `LAP ${lapNow}/${this.laps}`, 1.8);
      }
    }
    k.lap = k.s < 0 ? 1 : Math.min(this.laps + 1, Math.floor(k.s / len) + 1);
    k.progress = k.s;   // s is total arc-length travelled, grid included

    // item boxes, boost pads, ink slicks
    if (!k.item && k.roulette <= 0 && this.items.collect(k)) {
      k.roulette = 0.85;
      if (k.isPlayer) this.sound.pickup();
    }
    if (this.items.onPad(k) && k.boost < 0.7) {
      k.boost = 1.15;
      if (k.isPlayer) { this.sound.boost(); this.hud.showToast('⚡ BOOST PAD!', 1.0); }
    }
    const slick = this.items.slickHit(k);
    if (slick) {
      this.hitKart(k, slick.owner);
      slick.life = Math.min(slick.life, 0.01);
    }
    // kart-to-kart contact: gentle shove, starfruit bowls rivals aside
    for (const o of this.karts) {
      if (o === k) continue;
      const ds = o.progress - k.progress;
      if (Math.abs(ds) < 3.4 && Math.abs(o.lane - k.lane) < 0.34) {
        const push = (k.lane >= o.lane ? 1 : -1) * dt * 1.4;
        k.lane += push; o.lane -= push * 0.6;
        if (k.star > 0 && o.spin <= 0) this.hitKart(o, k);
        else if (Math.abs(k.speed - o.speed) > 9 && k.speed > o.speed) {
          k.speed = o.speed + 4;
          if (k.isPlayer) this.sound.bump();
        }
      }
    }
    if (k.boost > 0 && Math.random() < 0.75) {
      const p = k.pos.clone(); p.y += 0.5;
      this.particles.puff(p, k.star > 0 ? 0xffe29a : 0xffa63d, 1.1, 0.7);
    }
    this.syncKart(k, dt);
  }

  syncKart(k, dt) {
    const pos = this.circuit.place(k.s, k.lane, 0.06);
    k.pos.copy(pos);
    const heading = this.circuit.headingAt(k.s);
    const driftYaw = k.drift ? k.drift * -0.42 : k.steerVis * -0.13;
    k.view.group.position.copy(pos);
    k.view.group.rotation.y = heading + driftYaw + k.yawExtra;
    // body lean into steering, bob over the road, squash on boost
    k.view.body.rotation.z = k.steerVis * 0.09 + (k.drift ? k.drift * 0.1 : 0);
    k.view.body.rotation.x = k.boost > 0 ? -0.045 : 0.012 * Math.sin(this.clock * 22 + k.position);
    k.view.body.position.y = Math.abs(Math.sin(this.clock * 17 + k.position * 2)) * 0.035 * Math.min(1, Math.abs(k.speed) / 30);
    for (const w of k.view.wheels) {
      w.tyre.rotation.x += (k.speed * dt) / 0.42;
      w.hub.rotation.x = w.tyre.rotation.x;
      if (w.front) w.pivot.rotation.y = k.steerVis * 0.42;
    }
    k.view.wheel.rotation.z = -k.steerVis * 1.1;
    const boosting = k.boost > 0;
    for (const f of k.view.flames) {
      f.visible = boosting;
      if (boosting) f.scale.set(1, 0.85 + Math.random() * 0.5, 1);
    }
    k.view.shield.visible = k.shield > 0 || k.star > 0;
    if (k.view.shield.visible) {
      k.view.shield.material.color.set(k.star > 0 ? 0xffd76a : 0x7ad0ff);
      k.view.shield.rotation.y += dt * 1.6;
    }
    k.view.lantern.material.emissiveIntensity = 1.3 + Math.sin(this.clock * 6 + k.position) * 0.35;
  }
}
