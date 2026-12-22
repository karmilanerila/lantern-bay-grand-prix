// DOM HUD: position, lap counter, item slot, live standings, minimap with
// every kart as a coloured dot, toasts and the countdown numbers.
import { ITEMS } from './items.js';

const $ = (id) => document.getElementById(id);

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export class Hud {
  constructor(circuit) {
    this.circuit = circuit;
    this.position = $('hud-position');
    this.lap = $('hud-lap');
    this.time = $('hud-time');
    this.speed = $('hud-speed');
    this.item = $('hud-item');
    this.standings = $('hud-standings');
    this.toast = $('hud-toast');
    this.count = $('hud-count');
    this.hint = $('hud-hint');
    this.minimap = $('hud-minimap').getContext('2d');
    this.toastTimer = 0;
    // minimap projection from the circuit's bounding box
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const f of circuit.frames) {
      minX = Math.min(minX, f.p.x); maxX = Math.max(maxX, f.p.x);
      minZ = Math.min(minZ, f.p.z); maxZ = Math.max(maxZ, f.p.z);
    }
    this.bounds = { minX, maxX, minZ, maxZ };
  }

  showToast(text, seconds = 2.2) {
    this.toast.textContent = text;
    this.toast.style.opacity = '1';
    this.toastTimer = seconds;
  }

  setCount(text) { this.count.textContent = text; }
  setHint(text) { this.hint.textContent = text; }

  update(dt, race) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast.style.opacity = '0';
    }
    const me = race.player;
    this.position.innerHTML = `${me.position}<small>/${race.karts.length}</small>`;
    this.lap.textContent = me.finished ? 'FINISHED!' : `LAP ${Math.min(me.lap, race.laps)}/${race.laps}`;
    this.time.textContent = formatTime(race.clock);
    this.speed.innerHTML = `${Math.round(Math.abs(me.speed) * 3.6)}<small> km/h</small>`;

    const glyph = this.item.querySelector('.glyph');
    const label = this.item.querySelector('.label');
    if (me.roulette > 0) {
      this.item.classList.add('rolling');
      const ids = Object.keys(ITEMS);
      const id = ids[Math.floor(performance.now() / 90) % ids.length];
      glyph.textContent = ITEMS[id].glyph;
      label.textContent = 'ROLLING…';
    } else if (me.item) {
      this.item.classList.remove('rolling');
      glyph.textContent = ITEMS[me.item].glyph;
      label.textContent = ITEMS[me.item].label;
    } else {
      this.item.classList.remove('rolling');
      glyph.textContent = '🏮';
      label.textContent = 'GRAB A BOX';
    }

    this.standings.innerHTML = race.order
      .map((k, i) => `<div class="${k.isPlayer ? 'me' : ''}">${i + 1}. ${k.driver.name}${k.finished ? ' 🏁' : ''}</div>`)
      .join('');
    this.drawMinimap(race);
  }

  project(p) {
    const { minX, maxX, minZ, maxZ } = this.bounds;
    const pad = 26;
    const x = pad + ((p.x - minX) / (maxX - minX)) * (344 - pad * 2);
    const y = pad + ((p.z - minZ) / (maxZ - minZ)) * (264 - pad * 2);
    return [x, y];
  }

  drawMinimap(race) {
    const g = this.minimap;
    g.clearRect(0, 0, 344, 264);
    g.beginPath();
    this.circuit.frames.forEach((f, i) => {
      const [x, y] = this.project(f.p);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.closePath();
    g.strokeStyle = 'rgba(255,243,214,.9)';
    g.lineWidth = 9;
    g.lineJoin = 'round';
    g.stroke();
    g.strokeStyle = 'rgba(61,65,82,.95)';
    g.lineWidth = 5;
    g.stroke();
    // start line tick
    const [sx, sy] = this.project(this.circuit.frames[0].p);
    g.fillStyle = '#ffd76a';
    g.fillRect(sx - 3, sy - 9, 6, 18);
    for (const k of race.karts) {
      const [x, y] = this.project(k.pos);
      g.beginPath();
      g.arc(x, y, k.isPlayer ? 10 : 7.5, 0, Math.PI * 2);
      g.fillStyle = '#' + k.driver.colour.toString(16).padStart(6, '0');
      g.fill();
      g.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(20,16,52,.8)';
      g.lineWidth = k.isPlayer ? 3.5 : 2;
      g.stroke();
    }
  }
}
