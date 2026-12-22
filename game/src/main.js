// Lantern Bay Grand Prix — boot, dusk sky and lighting, chase camera,
// keyboard + mouse input, menu flow and deterministic screenshot scenes.
import * as THREE from 'three';
import { Circuit, buildScenery } from './track.js';
import { Particles } from './karts.js';
import { ItemField } from './items.js';
import { Race } from './race.js';
import { SoundBank } from './audio.js';
import { Hud, formatTime } from './hud.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x35355e, 190, 620);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1400);

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// dusk gradient sky dome, low sun disc and early stars
function buildSky() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#141c44');
  grad.addColorStop(0.38, '#3c2f6e');
  grad.addColorStop(0.60, '#a34a72');
  grad.addColorStop(0.78, '#ff9a5c');
  grad.addColorStop(1, '#ffd76a');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }));
  scene.add(dome);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(46, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, fog: false }));
  sun.position.set(-430, 88, -620);
  sun.lookAt(0, 40, 0);
  scene.add(sun);
  const starGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * Math.PI * 2;
    const e = 0.35 + Math.random() * 1.1;
    pts.push(Math.cos(a) * Math.cos(e) * 860, Math.sin(e) * 860, Math.sin(a) * Math.cos(e) * 860);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xfff6dd, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85,
  })));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(26, 28),
    new THREE.MeshBasicMaterial({ color: 0xf6f0dc, fog: false }));
  moon.position.set(520, 330, -560);
  moon.lookAt(0, 40, 0);
  scene.add(moon);
}
buildSky();

const sunLight = new THREE.DirectionalLight(0xffb37a, 2.5);
sunLight.position.set(-180, 130, -240);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.left = -70; sunLight.shadow.camera.right = 70;
sunLight.shadow.camera.top = 70; sunLight.shadow.camera.bottom = -70;
sunLight.shadow.camera.far = 700;
scene.add(sunLight);
scene.add(sunLight.target);
scene.add(new THREE.HemisphereLight(0x8a7ad6, 0x2e4a3a, 0.95));
const lanternGlow = new THREE.PointLight(0xffa63d, 900, 90, 1.9);
scene.add(lanternGlow);

const circuit = new Circuit();
const scenery = buildScenery(scene, circuit);
const particles = new Particles(scene);
const items = new ItemField(scene, circuit);
const sound = new SoundBank();
const hud = new Hud(circuit);
const race = new Race(scene, circuit, items, particles, sound, hud);

// ---------------- input: keyboard + mouse ----------------
const keys = new Set();
const mouse = { down: false, x: 0.5, steer: 0 };
let paused = false;
let useItemQueued = false;

const titleScreen = document.getElementById('title-screen');
const pauseScreen = document.getElementById('pause-screen');
const finishScreen = document.getElementById('finish-screen');

function startRace() {
  sound.unlock();
  titleScreen.classList.add('hidden');
  finishScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  paused = false;
  race.startCountdown();
  hud.setHint('W drive · A/D steer · SHIFT drift for boost · SPACE item · P pause');
  setTimeout(() => hud.setHint(''), 7000);
}

document.getElementById('start-button').addEventListener('click', startRace);
document.getElementById('again-button').addEventListener('click', startRace);
document.getElementById('resume-button').addEventListener('click', () => togglePause(false));

function togglePause(force) {
  if (race.phase !== 'racing' && race.phase !== 'countdown') return;
  paused = force !== undefined ? force : !paused;
  pauseScreen.classList.toggle('hidden', !paused);
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  sound.unlock();
  if (e.code === 'Space') useItemQueued = true;
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') {
    sound.setMuted(!sound.muted);
    hud.showToast(sound.muted ? '🔇 MUTED' : '🔊 SOUND ON', 1.1);
  }
  if (e.code === 'KeyR' && race.phase !== 'title') startRace();
  if (e.code === 'Enter' && race.phase === 'title') startRace();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  mouse.down = true;
  mouse.x = e.clientX / window.innerWidth;
});
window.addEventListener('pointerup', (e) => {
  if (mouse.down && race.phase === 'racing' && Math.abs(e.clientX / window.innerWidth - mouse.x) < 0.02) {
    useItemQueued = true;   // a clean click fires the item
  }
  mouse.down = false;
});
window.addEventListener('pointermove', (e) => {
  if (mouse.down) mouse.x = e.clientX / window.innerWidth;
});

function readInput() {
  let steer = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
  if (mouse.down) steer = THREE.MathUtils.clamp((mouse.x - 0.5) * 2.6, -1, 1);
  const input = {
    throttle: keys.has('KeyW') || keys.has('ArrowUp'),
    brake: keys.has('KeyS') || keys.has('ArrowDown'),
    steer,
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    useItem: useItemQueued,
  };
  useItemQueued = false;
  return input;
}

// ---------------- camera ----------------
const camPos = new THREE.Vector3(0, 26, -170);
const camLook = new THREE.Vector3();
let titleAngle = 0;

function updateCamera(dt, time) {
  const me = race.player;
  if (race.phase === 'title') {
    titleAngle += dt * 0.055;
    const c = circuit.place(circuit.length * 0.985, 0, 0);
    camPos.set(c.x + Math.cos(titleAngle) * 34, c.y + 13 + Math.sin(time * 0.3) * 2, c.z + Math.sin(titleAngle) * 34);
    camera.position.lerp(camPos, Math.min(1, dt * 2));
    camLook.copy(circuit.place(6, 0, 2));
    camera.lookAt(camLook);
    return;
  }
  const back = race.phase === 'countdown' ? 13.5 : 11.5;
  const height = race.phase === 'countdown' ? 5.6 : 4.7;
  const desired = circuit.place(me.s - back, me.lane * 0.72, height);
  camera.position.lerp(desired, Math.min(1, dt * (race.phase === 'countdown' ? 3 : 5.2)));
  const look = circuit.place(me.s + 17, me.lane * 0.9, 1.7);
  camLook.lerp(look, Math.min(1, dt * 7));
  camera.lookAt(camLook);
  const targetFov = me.boost > 0 ? 71 : 62;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
  camera.updateProjectionMatrix();
  // keep the shadow camera and warm lantern light travelling with the player
  sunLight.position.set(me.pos.x - 180, me.pos.y + 130, me.pos.z - 240);
  sunLight.target.position.copy(me.pos);
  lanternGlow.position.copy(me.pos).y += 7;
}

// ---------------- finish panel ----------------
let finishShown = false;
function showFinish() {
  if (finishShown) return;
  finishShown = true;
  const me = race.player;
  const place = me.position;
  const titles = { 1: '🏆 YOU WIN THE BAY!', 2: '🥈 SO CLOSE — SECOND!', 3: '🥉 PODIUM FINISH!' };
  document.getElementById('finish-title').textContent = titles[place] || `🏁 FINISHED ${place}${place === 4 ? 'TH' : 'TH'}`;
  document.getElementById('finish-subtitle').textContent =
    `Your time ${formatTime(me.finishTime)} · best lap ${me.bestLap === Infinity ? '—' : formatTime(me.bestLap)}`;
  document.getElementById('finish-table').innerHTML = race.order
    .map((k, i) => `<div class="${k.isPlayer ? 'me' : ''}">${i + 1}. ${k.driver.name}${k.finished ? ' — ' + formatTime(k.finishTime) : ' — still racing'}</div>`)
    .join('');
  finishScreen.classList.remove('hidden');
}

// ---------------- deterministic screenshot scenes ----------------
// ?shot=grid|race|item|finish stages a real moment of the game for the
// entry screenshots; normal play never passes a shot parameter.
const shot = new URLSearchParams(location.search).get('shot');
function stageShot(name) {
  titleScreen.classList.add('hidden');
  race.phase = 'racing';
  race.clock = 83.4;
  const len = circuit.length;
  const place = (k, s, lane, speed) => {
    k.s = s; k.lane = lane; k.speed = speed; k.progress = s;
    race.syncKart(k, 0.016);
  };
  if (name === 'grid') {
    race.reset();
    race.phase = 'countdown';
    race.countdown = 2.6;
    race.clock = 0;
    hud.setCount('3');
    hud.showToast('🏮 LANTERN BAY GRAND PRIX', 9);
    camera.position.copy(circuit.place(-40, 0, 10.5));
    camera.lookAt(circuit.place(4, 0, 2.4));
  } else if (name === 'race') {
    // lap 2, player boosting through the pack toward the gantry,
    // item boxes and the finish line all in frame
    const base = len * 0.962;
    race.karts.forEach((k, i) => {
      k.lap = 2;
      place(k, base + [0, 16, 11, 22, -9, 6, -16, 27][i], [-0.15, 0.45, -0.55, 0.1, -0.72, -0.35, 0.68, 0.55][i], 38);
    });
    race.player.boost = 2;
    race.player.item = 'firefly';
    race.player.drift = 1; race.player.driftCharge = 1.2;
    race.rank();
    hud.showToast('🔥 DRIFT BOOST — LAP 2!', 9);
    camera.position.copy(circuit.place(base - 12.5, -0.1, 5.4));
    camera.lookAt(circuit.place(base + 22, 0.1, 1.8));
  } else if (name === 'item') {
    // harbour hairpin: shield up, firefly away, boxes ahead, slick behind
    const base = len * 0.335;
    race.karts.forEach((k, i) => {
      k.lap = 2;
      place(k, base + [0, 15, 24, -15, 8, -20, 33, -27][i], [0.1, -0.4, 0.45, -0.72, -0.62, 0.68, 0.05, 0.4][i], 34);
    });
    race.player.shield = 8;
    race.player.item = 'boost';
    items.dropSlick(race.karts[4]);
    items.launchFirefly(race.player, race.karts[1]);
    const f = items.fireflies[0];
    if (f) f.pos.copy(circuit.place(base + 8, -0.15, 1.4));
    race.rank();
    hud.showToast('✨ FIREFLY AWAY — SHIELD UP!', 9);
    camera.position.copy(circuit.place(base - 12, 0.35, 5.2));
    camera.lookAt(circuit.place(base + 20, -0.1, 1.8));
  } else if (name === 'finish') {
    const base = len * 2.995;
    race.karts.forEach((k, i) => {
      k.lap = 3;
      place(k, base + [0, -11, -17, -23, -29, -35, -41, -47][i], [0.05, -0.62, 0.5, -0.15, 0.62, -0.62, 0.2, -0.35][i], 40);
      k.progress = k.s;
    });
    race.player.boost = 2;
    race.rank();
    hud.showToast('🏁 CROSSING FIRST!', 9);
    camera.position.copy(circuit.place(len * 2.995 - 13, 0.5, 5.6));
    camera.lookAt(circuit.place(len * 3 + 10, 0, 2.2));
  }
  for (const k of race.karts) race.syncKart(k, 0.016);
  hud.update(0.016, race);
  renderer.render(scene, camera);
}

// ---------------- main loop ----------------
let last = performance.now();
let elapsed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (!paused && !shot) {
    // fixed-step the simulation so race time stays real even on slow frames
    const input = readInput();
    let remaining = dt;
    let firstStep = true;
    while (remaining > 0.0001) {
      const step = Math.min(remaining, 1 / 60);
      race.update(step, firstStep ? input : { ...input, useItem: false });
      firstStep = false;
      remaining -= step;
    }
    items.update(dt, elapsed);
    particles.update(dt);
    if (scenery.userData.beamPivot) scenery.userData.beamPivot.rotation.y = elapsed * 0.45;
    const lights = scenery.userData.startLights || [];
    lights.forEach((bulb, i) => {
      const on = race.phase === 'countdown' && race.countdown < 3.1 - i * 1.0;
      const go = race.phase === 'racing' && race.clock < 1.2;
      bulb.material.emissive.set(go ? 0x2ed35a : on ? 0xff2e2e : 0x000000);
      bulb.material.emissiveIntensity = on || go ? 2.2 : 0;
    });
    updateCamera(dt, elapsed);
    hud.update(dt, race);
    sound.engine(Math.abs(race.player.speed) / 55, race.player.boost > 0);
    sound.music(dt, race.phase === 'racing');
    if (race.phase === 'finished') showFinish();
    if (race.phase === 'countdown') finishShown = false;
  }
  renderer.render(scene, camera);
}

if (shot) {
  stageShot(shot);
  // keep rendering the staged scene so screenshot tools see a live frame
  const renderStaged = () => { renderer.render(scene, camera); requestAnimationFrame(renderStaged); };
  requestAnimationFrame(renderStaged);
} else {
  camera.position.copy(circuit.place(-46, 0, 15));
  requestAnimationFrame(frame);
}

// exposed for local play-testing and screenshot verification
window.__lanternBay = { race, circuit, items, startRace, stageShot };
