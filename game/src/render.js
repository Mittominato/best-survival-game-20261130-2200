// Emberfall Vale — everything the eye sees. The world, its creatures, the
// day-night light and the survival HUD are all drawn on one canvas.
import { WORLD, VIEW, DAY, PLAYER, FIRE, TORCH, WOLF } from './config.js';
import { KIND_TREE, KIND_ROCK, KIND_BUSH } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const SKY_DAY = ['#8ec9ee', '#bfe3f7'];
const SKY_DUSK = ['#e8975a', '#7a5a8e'];
const SKY_NIGHT = ['#0b1026', '#1c2a4a'];
const SKY_DAWN = ['#f7c873', '#e88ca0'];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixColor(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

function rgb(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}

/** Sky and ground tint for a time of day 0..1. */
function skyColors(dayTime) {
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  if (dayTime < DAY.dayEnd) return { top: hex(SKY_DAY[0]), bottom: hex(SKY_DAY[1]), dark: 0 };
  if (dayTime < DAY.duskEnd) {
    const t = (dayTime - DAY.dayEnd) / (DAY.duskEnd - DAY.dayEnd);
    return { top: mixColor(hex(SKY_DAY[0]), hex(SKY_DUSK[0]), t), bottom: mixColor(hex(SKY_DAY[1]), hex(SKY_DUSK[1]), t), dark: t * 0.25 };
  }
  if (dayTime < DAY.nightEnd) return { top: hex(SKY_NIGHT[0]), bottom: hex(SKY_NIGHT[1]), dark: 0.72 };
  const t = (dayTime - DAY.nightEnd) / (1 - DAY.nightEnd);
  return { top: mixColor(hex(SKY_NIGHT[0]), hex(SKY_DAWN[0]), t), bottom: mixColor(hex(SKY_NIGHT[1]), hex(SKY_DAWN[1]), t), dark: 0.72 * (1 - t) };
}

function phaseName(dayTime) {
  if (dayTime < DAY.dayEnd) return 'Day';
  if (dayTime < DAY.duskEnd) return 'Dusk';
  if (dayTime < DAY.nightEnd) return 'Night';
  return 'Dawn';
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // The night darkness is painted on its own layer, so the light holes cut
  // through the dark without erasing the world drawn underneath.
  const darkCanvas = document.createElement('canvas');
  darkCanvas.width = VIEW.width;
  darkCanvas.height = VIEW.height;
  const darkCtx = darkCanvas.getContext('2d');

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  function drawGround(camera, sky) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, rgb(sky.top));
    grad.addColorStop(1, rgb(sky.bottom));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Grass field, darker toward night.
    const g = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
    const tint = 1 - sky.dark * 0.55;
    g.addColorStop(0, rgb([86 * tint + 20, 140 * tint + 12, 74 * tint + 10]));
    g.addColorStop(1, rgb([62 * tint + 14, 112 * tint + 10, 58 * tint + 8]));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawPond(camera) {
    const pond = WORLD.pond;
    ctx.save();
    ctx.translate(pond.x - camera.x, pond.y - camera.y);
    ctx.fillStyle = '#3f7fae';
    ctx.beginPath();
    ctx.ellipse(0, 0, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(-40, -30, pond.rx * 0.55, pond.ry * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, pond.rx + 4, pond.ry + 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawTuft(tuft, camera) {
    const x = tuft.x - camera.x;
    const y = tuft.y - camera.y;
    if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) return;
    if (tuft.kind === 'grass') {
      ctx.strokeStyle = tuft.shade > 0.5 ? '#5da24a' : '#4c8a3e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x - 6, y - 9);
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 11);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 6, y - 8);
      ctx.stroke();
    } else if (tuft.kind === 'flower') {
      ctx.fillStyle = tuft.shade > 0.5 ? '#ff9ec4' : '#ffd166';
      ctx.beginPath();
      ctx.arc(x, y - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3e7a34';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 4);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#8b8f7a';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTree(node, camera, time) {
    const x = node.x - camera.x;
    const y = node.y - camera.y;
    if (x < -90 || x > VIEW.width + 90 || y < -120 || y > VIEW.height + 90) return;
    const sway = Math.sin(time * 0.9 + node.sway) * 2.5;
    const s = node.size;
    ctx.save();
    ctx.translate(x, y);
    // Trunk
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-5 * s, -34 * s, 10 * s, 34 * s);
    // Pine crown
    ctx.fillStyle = '#2e6b34';
    ctx.beginPath();
    ctx.moveTo(-34 * s + sway, -28 * s);
    ctx.lineTo(sway, -92 * s);
    ctx.lineTo(34 * s + sway, -28 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a7d3f';
    ctx.beginPath();
    ctx.moveTo(-26 * s + sway, -52 * s);
    ctx.lineTo(sway, -104 * s);
    ctx.lineTo(26 * s + sway, -52 * s);
    ctx.closePath();
    ctx.fill();
    // Fruit marks while it still gives wood
    if (node.hitsLeft > 0) {
      ctx.fillStyle = '#ffd27d';
      ctx.beginPath();
      ctx.arc(-10 * s, -48 * s, 3, 0, Math.PI * 2);
      ctx.arc(12 * s, -62 * s, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRock(node, camera) {
    const x = node.x - camera.x;
    const y = node.y - camera.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    const s = node.size;
    ctx.fillStyle = '#8d97a0';
    ctx.beginPath();
    ctx.moveTo(x - 30 * s, y + 8);
    ctx.lineTo(x - 18 * s, y - 26 * s);
    ctx.lineTo(x + 8 * s, y - 32 * s);
    ctx.lineTo(x + 30 * s, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab3bb';
    ctx.beginPath();
    ctx.moveTo(x - 18 * s, y - 26 * s);
    ctx.lineTo(x + 8 * s, y - 32 * s);
    ctx.lineTo(x + 2 * s, y - 8);
    ctx.closePath();
    ctx.fill();
    if (node.hitsLeft > 0) {
      ctx.fillStyle = '#e8ecf0';
      ctx.beginPath();
      ctx.arc(x - 6 * s, y - 14, 3, 0, Math.PI * 2);
      ctx.arc(x + 10 * s, y - 20, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBush(node, camera, time) {
    const x = node.x - camera.x;
    const y = node.y - camera.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    const s = node.size;
    const sway = Math.sin(time * 1.2 + node.sway) * 1.5;
    ctx.fillStyle = '#3f7a37';
    ctx.beginPath();
    ctx.arc(x - 14 * s, y - 8, 16 * s, 0, Math.PI * 2);
    ctx.arc(x + 12 * s, y - 10, 18 * s, 0, Math.PI * 2);
    ctx.arc(x, y - 20, 18 * s, 0, Math.PI * 2);
    ctx.fill();
    if (node.hitsLeft > 0) {
      ctx.fillStyle = '#ff5d7e';
      for (let i = 0; i < node.hitsLeft; i += 1) {
        const bx = x + [-14, 10, 0][i] * s + sway;
        const by = y + [-16, -20, -6][i] * s;
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCampfire(fire, camera, time) {
    const x = fire.x - camera.x;
    const y = fire.y - camera.y;
    if (x < -260 || x > VIEW.width + 260 || y < -260 || y > VIEW.height + 260) return;
    const flicker = Math.sin(time * 9) * 3 + Math.sin(time * 23) * 2;
    // Stone ring
    ctx.fillStyle = '#7d838a';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 24, y + Math.sin(a) * 12, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 4);
    ctx.lineTo(x + 14, y - 6);
    ctx.moveTo(x + 14, y + 4);
    ctx.lineTo(x - 14, y - 6);
    ctx.stroke();
    // Flame
    const flameH = 34 + flicker;
    const grad = ctx.createRadialGradient(x, y - 14, 2, x, y - 14, 46);
    grad.addColorStop(0, 'rgba(255,214,120,0.95)');
    grad.addColorStop(0.5, 'rgba(255,140,60,0.75)');
    grad.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.quadraticCurveTo(x - 18, y - flameH, x, y - flameH - 8);
    ctx.quadraticCurveTo(x + 18, y - flameH, x + 16, y);
    ctx.closePath();
    ctx.fill();
    // Embers
    ctx.fillStyle = '#ffcf6e';
    for (let i = 0; i < 4; i += 1) {
      const ey = y - 20 - ((time * 30 + i * 17) % 46);
      ctx.globalAlpha = 1 - (y - ey) / 70;
      ctx.fillRect(x + Math.sin(time * 3 + i * 2) * 8 - 1.5, ey, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  function drawWall(wall, camera) {
    const x = wall.x - camera.x;
    const y = wall.y - camera.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(wall.angle);
    ctx.fillStyle = '#8a6b3d';
    ctx.fillRect(-52, -8, 104, 16);
    ctx.fillStyle = '#a8854e';
    ctx.fillRect(-52, -8, 104, 6);
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-52, -14, 8, 28);
    ctx.fillRect(44, -14, 8, 28);
    ctx.restore();
  }

  function drawPlayer(player, camera, time) {
    const x = player.x - camera.x;
    const y = player.y - camera.y;
    const bob = Math.sin(time * 6) * 1.5;
    ctx.save();
    ctx.translate(x, y);
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 16, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak
    ctx.fillStyle = player.hurtFlash > 0 ? '#ff8a8a' : '#3f6fb5';
    ctx.beginPath();
    ctx.moveTo(-16, 14);
    ctx.quadraticCurveTo(-20, -12, 0, -16);
    ctx.quadraticCurveTo(20, -12, 16, 14);
    ctx.closePath();
    ctx.fill();
    // Belt + satchel
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(-14, 2, 28, 4);
    ctx.fillStyle = '#8a6b3d';
    ctx.fillRect(8, 4, 10, 12);
    // Head + hood
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(0, -22 + bob * 0.3, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f5a94';
    ctx.beginPath();
    ctx.moveTo(-13, -20);
    ctx.quadraticCurveTo(0, -40, 13, -20);
    ctx.quadraticCurveTo(0, -28, -13, -20);
    ctx.closePath();
    ctx.fill();
    // Axe swing
    if (player.swing > 0) {
      const t = 1 - player.swing / 0.32;
      const angle = -1.2 + t * 2.4 + Math.atan2(player.faceY, player.faceX);
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(38, 0);
      ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(38, -9);
      ctx.lineTo(50, 0);
      ctx.lineTo(38, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Axe resting on the shoulder
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(12, -6);
      ctx.lineTo(26, -22);
      ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.moveTo(26, -30);
      ctx.lineTo(36, -20);
      ctx.lineTo(26, -14);
      ctx.closePath();
      ctx.fill();
    }
    // Torch glow in hand
    if (player.torch) {
      ctx.fillStyle = '#ffcf6e';
      ctx.beginPath();
      ctx.arc(-16, -2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWolf(wolf, camera, time) {
    const x = wolf.x - camera.x;
    const y = wolf.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    const run = Math.sin(time * 11 + wolf.id) * 3;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = wolf.flash > 0 ? '#8a8f9a' : '#4a4a55';
    // Body
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head + snout
    ctx.beginPath();
    ctx.arc(24, -6, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(32, -10);
    ctx.lineTo(42, -4);
    ctx.lineTo(32, 0);
    ctx.closePath();
    ctx.fill();
    // Ears
    ctx.beginPath();
    ctx.moveTo(16, -14);
    ctx.lineTo(20, -26);
    ctx.lineTo(26, -14);
    ctx.closePath();
    ctx.fill();
    // Tail
    ctx.strokeStyle = '#4a4a55';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-24, -2);
    ctx.quadraticCurveTo(-36, -10 + run, -40, 2 + run);
    ctx.stroke();
    // Legs
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 5;
    for (const lx of [-14, -4, 8, 18]) {
      ctx.beginPath();
      ctx.moveTo(lx, 8);
      ctx.lineTo(lx + (lx % 2 === 0 ? run : -run), 18);
      ctx.stroke();
    }
    // Glowing eyes — the threat you spot first in the dark
    ctx.fillStyle = '#ffcf3d';
    ctx.beginPath();
    ctx.arc(27, -9, 2.6, 0, Math.PI * 2);
    ctx.arc(20, -9, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Health pips
    if (wolf.health < WOLF.maxHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-24, -40, 48, 5);
      ctx.fillStyle = '#ff5d5d';
      ctx.fillRect(-24, -40, 48 * (wolf.health / WOLF.maxHealth), 5);
    }
    ctx.restore();
  }

  function drawNight(camera, state, sky) {
    if (sky.dark <= 0.02 && state.campfires.length === 0 && !state.player.torch) return;
    darkCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    // Darkness over the whole frame, thinner near the player.
    const dark = darkCtx.createRadialGradient(
      state.player.x - camera.x, state.player.y - camera.y, 60,
      state.player.x - camera.x, state.player.y - camera.y, 520,
    );
    dark.addColorStop(0, `rgba(6,8,24,${sky.dark * 0.25})`);
    dark.addColorStop(0.55, `rgba(6,8,24,${sky.dark * 0.75})`);
    dark.addColorStop(1, `rgba(6,8,24,${sky.dark})`);
    darkCtx.fillStyle = dark;
    darkCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Punch light holes through the dark layer only.
    darkCtx.globalCompositeOperation = 'destination-out';
    for (const fire of state.campfires) {
      const g = darkCtx.createRadialGradient(fire.x - camera.x, fire.y - camera.y, 10, fire.x - camera.x, fire.y - camera.y, FIRE.lightRadius);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(fire.x - camera.x, fire.y - camera.y, FIRE.lightRadius, 0, Math.PI * 2);
      darkCtx.fill();
    }
    if (state.player.torch) {
      const px = state.player.x - camera.x;
      const py = state.player.y - camera.y;
      const g = darkCtx.createRadialGradient(px, py, 10, px, py, TORCH.lightRadius);
      g.addColorStop(0, 'rgba(0,0,0,0.9)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = g;
      darkCtx.beginPath();
      darkCtx.arc(px, py, TORCH.lightRadius, 0, Math.PI * 2);
      darkCtx.fill();
    }
    darkCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(darkCanvas, 0, 0);
    // Warm firelight tint over the lit ground.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fire of state.campfires) {
      const g = ctx.createRadialGradient(fire.x - camera.x, fire.y - camera.y, 8, fire.x - camera.x, fire.y - camera.y, FIRE.lightRadius * 0.8);
      g.addColorStop(0, 'rgba(255,150,50,0.20)');
      g.addColorStop(1, 'rgba(255,150,50,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fire.x - camera.x, fire.y - camera.y, FIRE.lightRadius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStars(camera, state, sky, time) {
    if (sky.dark < 0.3) return;
    ctx.save();
    ctx.globalAlpha = (sky.dark - 0.3) * 1.2;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i += 1) {
      const sx = ((i * 173 + 41) % VIEW.width);
      const sy = ((i * 97 + 13) % 300);
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = ((sky.dark - 0.3) * 1.2) * (0.4 + 0.6 * tw);
      ctx.fillRect(sx, sy, 2, 2);
    }
    // Moon
    ctx.globalAlpha = (sky.dark - 0.3) * 1.2;
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath();
    ctx.arc(VIEW.width - 150, 84, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(200,190,160,0.7)';
    ctx.beginPath();
    ctx.arc(VIEW.width - 160, 76, 6, 0, Math.PI * 2);
    ctx.arc(VIEW.width - 140, 94, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSun(camera, sky, time) {
    if (sky.dark > 0.3) return;
    const t = time % DAY.lengthSeconds;
    const arc = (t / DAY.lengthSeconds) * Math.PI;
    const sx = 120 + (VIEW.width - 240) * (t / DAY.lengthSeconds);
    const sy = 190 - Math.sin(arc) * 130;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,223,107,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function bar(x, y, w, h, fraction, fill, label, icon) {
    ctx.fillStyle = 'rgba(10,14,22,0.72)';
    ctx.fillRect(x - 30, y - 4, w + 60, h + 22);
    ctx.fillStyle = '#2a2f3a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * fraction), h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${icon} ${label}`, x - 26, y + h / 2 + 0.5);
  }

  function drawHud(state, screen) {
    const p = state.player;
    // Top-left vitals
    bar(52, 18, 210, 14, p.health / PLAYER.maxHealth, '#e5484d', `${Math.ceil(p.health)} / ${PLAYER.maxHealth}`, '♥');
    bar(52, 48, 210, 14, p.hunger / PLAYER.maxHunger, '#f5a524', `${Math.ceil(p.hunger)} / ${PLAYER.maxHunger}`, '🍗');
    // Day + phase dial
    ctx.fillStyle = 'rgba(10,14,22,0.72)';
    ctx.fillRect(VIEW.width - 268, 14, 252, 52);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const phase = phaseName(state.dayTime);
    ctx.fillText(`Day ${state.day} — ${phase}`, VIEW.width - 30, 30);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#ffd27d';
    const threat = state.wolves.length > 0 ? `⚠ ${state.wolves.length} wolf${state.wolves.length > 1 ? 'ves' : ''} near` : 'The vale is quiet… for now';
    ctx.fillText(threat, VIEW.width - 30, 52);
    // Objective line
    ctx.fillStyle = 'rgba(10,14,22,0.6)';
    ctx.fillRect(16, 84, 470, 26);
    ctx.fillStyle = '#e8ecf0';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const goal = state.won
      ? 'You survived Emberfall Vale — the dawn is yours!'
      : state.day >= DAY.winDay - 1
        ? `Survive until the dawn of Day ${DAY.winDay} — one more night!`
        : `Survive until the dawn of Day ${DAY.winDay}. Gather by day, hide by night.`;
    ctx.fillText(`★ ${goal}`, 28, 97);
    // Messages
    ctx.textAlign = 'left';
    state.messages.forEach((m, i) => {
      const age = state.time - m.at;
      ctx.globalAlpha = Math.max(0, 1 - age / 7);
      ctx.fillStyle = 'rgba(10,14,22,0.55)';
      const w = ctx.measureText(m.text).width + 20;
      ctx.fillRect(16, 118 + i * 26, w, 22);
      ctx.fillStyle = '#ffffff';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(m.text, 26, 129 + i * 26);
    });
    ctx.globalAlpha = 1;
    drawHotbar(state);
    // Controls hint, first day only
    if (state.day === 1 && state.time < 25 && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(10,14,22,0.65)';
      ctx.fillRect(VIEW.width / 2 - 330, VIEW.height - 118, 660, 30);
      ctx.fillStyle = '#ffffff';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASD move · Click to chop, mine & fight · B campfire · N wall · T torch · C cook · 1/2/3 eat', VIEW.width / 2, VIEW.height - 103);
    }
    // Hurt vignette
    if (p.hurtFlash > 0) {
      ctx.fillStyle = `rgba(229,72,77,${p.hurtFlash * 0.28})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  const SLOTS = [
    { key: 'wood', label: 'Wood', icon: '🪵', color: '#a8854e' },
    { key: 'stone', label: 'Stone', icon: '🪨', color: '#9aa5ad' },
    { key: 'berry', label: 'Berry', icon: '🫐', color: '#ff5d7e' },
    { key: 'meat', label: 'Meat', icon: '🥩', color: '#d88a8a' },
    { key: 'meal', label: 'Meal', icon: '🍲', color: '#ffb347' },
    { key: 'roast', label: 'Roast', icon: '🍖', color: '#ff9d45' },
    { key: 'torch', label: 'Torch', icon: '🔥', color: '#ffcf6e' },
    { key: 'fire', label: 'Fire', icon: '🏕', color: '#ff8a3d' },
  ];

  function drawHotbar(state) {
    const slotW = 72;
    const slotH = 62;
    const gap = 6;
    const total = SLOTS.length * slotW + (SLOTS.length - 1) * gap;
    const x0 = (VIEW.width - total) / 2;
    const y0 = VIEW.height - slotH - 14;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    SLOTS.forEach((slot, i) => {
      const x = x0 + i * (slotW + gap);
      const count = slot.key === 'torch'
        ? (state.player.torch ? 1 : 0)
        : slot.key === 'fire'
          ? state.campfires.length
          : state.inventory[slot.key];
      ctx.fillStyle = 'rgba(10,14,22,0.72)';
      ctx.fillRect(x, y0, slotW, slotH);
      ctx.strokeStyle = count > 0 ? slot.color : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = count > 0 ? 2 : 1;
      ctx.strokeRect(x, y0, slotW, slotH);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(slot.icon, x + slotW / 2, y0 + 16);
      ctx.fillStyle = count > 0 ? '#ffffff' : '#8a919e';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(String(count), x + slotW / 2, y0 + 38);
      ctx.fillStyle = '#c9ced6';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(slot.label, x + slotW / 2, y0 + 53);
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INVENTORY', VIEW.width / 2, y0 - 12);
  }

  function drawFloats(state, camera) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - camera.x, f.y - camera.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(state, camera) {
    for (const part of state.particles) {
      ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
      ctx.fillStyle = part.color;
      ctx.fillRect(part.x - camera.x - part.size / 2, part.y - camera.y - part.size / 2, part.size, part.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawWorld(state, camera, time) {
    const sky = skyColors(state.dayTime);
    drawGround(camera, sky);
    for (const tuft of state.tufts) drawTuft(tuft, camera);
    drawPond(camera);
    // Draw order: far things first, sorted by y so near things overlap far ones.
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, fn: () => {
      if (node.kind === KIND_TREE) drawTree(node, camera, time);
      else if (node.kind === KIND_ROCK) drawRock(node, camera);
      else drawBush(node, camera, time);
    } });
    for (const wall of state.walls) drawables.push({ y: wall.y, fn: () => drawWall(wall, camera) });
    for (const fire of state.campfires) drawables.push({ y: fire.y, fn: () => drawCampfire(fire, camera, time) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, fn: () => drawWolf(wolf, camera, time) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state.player, camera, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state, camera);
    drawFloats(state, camera);
    drawSun(camera, sky, time);
    drawStars(camera, state, sky, time);
    drawNight(camera, state, sky);
  }

  function drawTitle(state) {
    drawWorld(state, { x: state.player.x - VIEW.width / 2, y: state.player.y - VIEW.height / 2 }, state.time);
    ctx.fillStyle = 'rgba(8,10,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27d';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('Emberfall Vale', VIEW.width / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('A tiny survival game — gather by day, hide by night.', VIEW.width / 2, 236);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#e8ecf0';
    const lines = [
      'Chop wood · mine stone · pick berries — then build a campfire before dark.',
      'Wolves hunt at night. Firelight keeps them back; your axe sends them running.',
      'Cook berries and meat at the fire. Eat, or hunger will eat you.',
      `Survive until the dawn of Day ${DAY.winDay} to win.`,
      '',
      'WASD / arrows — move      Click — chop, mine, fight',
      'B — campfire (5 wood + 3 stone)      N — wall (6 wood)',
      'T — torch (2 wood)      C — cook at the fire      1 / 2 / 3 — eat',
      '',
      'Click or press Enter to begin',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 300 + i * 28));
    ctx.fillStyle = '#ffd27d';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('▶  Click to play', VIEW.width / 2, 300 + lines.length * 28 + 12);
  }

  function drawEndCard(title, subtitle, lines, accent) {
    ctx.fillStyle = 'rgba(8,10,20,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText(title, VIEW.width / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px Georgia, serif';
    ctx.fillText(subtitle, VIEW.width / 2, 268);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#e8ecf0';
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 330 + i * 28));
    ctx.fillStyle = '#ffd27d';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Press R or click to play again', VIEW.width / 2, 330 + lines.length * 28 + 16);
  }

  function draw(state, screen, best) {
    const camera = {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, state.player.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, state.player.y - VIEW.height / 2)),
    };
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    drawWorld(state, camera, state.time);
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,10,20,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px Georgia, serif';
      ctx.fillText('Paused', VIEW.width / 2, 320);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('Press Esc to keep surviving', VIEW.width / 2, 360);
    } else if (screen === SCREEN_OVER) {
      const s = state.stats;
      drawEndCard('The vale claims you…', `You survived ${state.day} day${state.day > 1 ? 's' : ''} in Emberfall Vale.`, [
        `Gathered ${s.gathered} resources · built ${s.built} things · cooked ${s.cooked} meals · drove off ${s.wolvesDown} wolves`,
        `Best survival: ${best} day${best === 1 ? '' : 's'}`,
        'Tip: raise a campfire before dusk — wolves fear its light.',
      ], '#ff8a7a');
    } else if (screen === SCREEN_WIN) {
      const s = state.stats;
      drawEndCard('Dawn of Day 4 — you survived!', 'Emberfall Vale is yours. The fire still burns, and so do you.', [
        `Gathered ${s.gathered} resources · built ${s.built} things · cooked ${s.cooked} meals · drove off ${s.wolvesDown} wolves`,
        `Best survival: ${best} day${best === 1 ? '' : 's'}`,
      ], '#ffd27d');
    }
  }

  return { draw, resize };
}
