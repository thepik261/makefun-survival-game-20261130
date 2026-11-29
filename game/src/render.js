// Drawing only: the world's state and the current screen in, pixels out. The camera
// follows the player across the Vale; the HUD is painted in the same wood-and-gold
// art as the world. Day and night are a darkness layer with holes of warm light
// cut where fires and torches burn.
import { FONT, PALETTE, PLAYER, VIEW, WORLD } from './config.js';
import { lightLevel } from './world.js';
import { RECIPES, costText } from './craft.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const INV_LABELS = [
  { key: 'wood', name: 'Wood', color: '#a8763e' },
  { key: 'stone', name: 'Stone', color: '#9a9aa2' },
  { key: 'berry', name: 'Berries', color: '#d94f5c' },
  { key: 'flint', name: 'Flint', color: '#c9c9d4' },
  { key: 'roast', name: 'Roast', color: '#f2a33c' },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW.width;
  light.height = VIEW.height;
  const lightCtx = light.getContext('2d');
  const camera = { x: 0, y: 0 };
  const fonts = new Map();

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function updateCamera(player) {
    camera.x = Math.min(WORLD.width - VIEW.width, Math.max(0, player.x - VIEW.width / 2));
    camera.y = Math.min(WORLD.height - VIEW.height, Math.max(0, player.y - VIEW.height / 2));
  }

  function drawGround(state) {
    context.fillStyle = PALETTE.grass;
    context.fillRect(camera.x, camera.y, VIEW.width, VIEW.height);
    // Mown patches of lighter and darker grass, scattered by a hash of their cell so
    // they read as meadow, not a grid.
    for (let gx = 0; gx < WORLD.width; gx += 110) {
      for (let gy = 0; gy < WORLD.height; gy += 110) {
        const hash = ((gx * 31 + gy * 17) % 100) / 100;
        if (hash < 0.42) {
          context.fillStyle = hash < 0.21 ? PALETTE.grassLight : PALETTE.grassDark;
          const ox = ((gx * 13 + gy * 7) % 41);
          const oy = ((gx * 7 + gy * 23) % 41);
          const size = 52 + ((gx * 11 + gy * 5) % 48);
          context.fillRect(gx + ox, gy + oy, size, size * 0.8);
        }
      }
    }
    for (const spot of state.decor || []) {
      if (spot.kind === 'flower') {
        context.fillStyle = spot.shade < 0.33 ? '#e8a2b8' : spot.shade < 0.66 ? '#f2e6a2' : '#c9a2e8';
        context.beginPath();
        context.arc(spot.x, spot.y, 3, 0, Math.PI * 2);
        context.fill();
      } else {
        context.strokeStyle = PALETTE.grassDark;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(spot.x - 4, spot.y);
        context.lineTo(spot.x - 2, spot.y - 7);
        context.moveTo(spot.x + 2, spot.y);
        context.lineTo(spot.x + 4, spot.y - 8);
        context.stroke();
      }
    }
    const pond = state.pondRef;
    if (pond) {
      context.fillStyle = PALETTE.pondEdge;
      context.beginPath();
      context.ellipse(pond.x, pond.y, pond.rx + 8, pond.ry + 8, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.pond;
      context.beginPath();
      context.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(255,255,255,0.25)';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(pond.x - 40, pond.y - 10, 60, 14, 0, 0.2, Math.PI - 0.4);
      context.stroke();
    }
  }

  function drawTree(node) {
    const sway = Math.sin(node.x * 0.01 + performance.now() / 900) * 2;
    context.fillStyle = PALETTE.treeTrunk;
    context.fillRect(node.x - 5, node.y - 6, 10, 18);
    context.fillStyle = node.amount > 0 ? PALETTE.treeLeaf : PALETTE.treeLeafLight;
    context.beginPath();
    context.moveTo(node.x + sway - 26, node.y - 6);
    context.lineTo(node.x + sway, node.y - 52);
    context.lineTo(node.x + sway + 26, node.y - 6);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(node.x + sway - 19, node.y - 30);
    context.lineTo(node.x + sway, node.y - 68);
    context.lineTo(node.x + sway + 19, node.y - 30);
    context.closePath();
    context.fill();
    if (node.amount <= 0) {
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(node.x - 8, node.y - 10, 16, 10);
    }
  }

  function drawRock(node) {
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.moveTo(node.x - 22, node.y + 8);
    context.lineTo(node.x - 14, node.y - 16);
    context.lineTo(node.x + 8, node.y - 20);
    context.lineTo(node.x + 22, node.y + 2);
    context.lineTo(node.x + 12, node.y + 12);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.moveTo(node.x - 16, node.y + 4);
    context.lineTo(node.x - 10, node.y - 12);
    context.lineTo(node.x + 6, node.y - 15);
    context.lineTo(node.x + 16, node.y + 0);
    context.closePath();
    context.fill();
  }

  function drawBush(node) {
    context.fillStyle = PALETTE.berryBush;
    context.beginPath();
    context.arc(node.x - 10, node.y, 13, 0, Math.PI * 2);
    context.arc(node.x + 10, node.y - 2, 13, 0, Math.PI * 2);
    context.arc(node.x, node.y - 10, 14, 0, Math.PI * 2);
    context.fill();
    if (node.amount > 0) {
      context.fillStyle = PALETTE.berry;
      for (let i = 0; i < node.amount; i += 1) {
        context.beginPath();
        context.arc(node.x - 12 + i * 11, node.y - 6 + (i % 2) * 8, 4, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawFlint(node) {
    context.fillStyle = PALETTE.flint;
    context.beginPath();
    context.moveTo(node.x - 10, node.y + 6);
    context.lineTo(node.x - 2, node.y - 10);
    context.lineTo(node.x + 6, node.y + 2);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(node.x + 2, node.y + 8);
    context.lineTo(node.x + 12, node.y - 4);
    context.lineTo(node.x + 14, node.y + 8);
    context.closePath();
    context.fill();
  }

  function drawFire(fire, time) {
    const flicker = 1 + Math.sin(time * 9 + fire.x) * 0.12 + Math.sin(time * 23 + fire.y) * 0.08;
    context.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      context.beginPath();
      context.arc(fire.x + Math.cos(a) * 20, fire.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#3a2a1a';
    context.beginPath();
    context.ellipse(fire.x, fire.y + 4, 18, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.fire;
    context.beginPath();
    context.moveTo(fire.x - 11, fire.y + 4);
    context.quadraticCurveTo(fire.x - 8, fire.y - 26 * flicker, fire.x, fire.y - 34 * flicker);
    context.quadraticCurveTo(fire.x + 8, fire.y - 26 * flicker, fire.x + 11, fire.y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.moveTo(fire.x - 6, fire.y + 4);
    context.quadraticCurveTo(fire.x - 4, fire.y - 14 * flicker, fire.x, fire.y - 18 * flicker);
    context.quadraticCurveTo(fire.x + 4, fire.y - 14 * flicker, fire.x + 6, fire.y + 4);
    context.closePath();
    context.fill();
  }

  function drawPlayer(state) {
    const p = state.player;
    const bob = p.walking ? Math.sin(p.walkPhase) * 2 : 0;
    const blink = p.hurtFlash > 0 && Math.floor(p.hurtFlash * 12) % 2 === 0;
    if (blink) return;
    context.save();
    context.translate(p.x, p.y + bob);
    // Cloak.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(-13, 12);
    context.lineTo(-9, -12);
    context.lineTo(9, -12);
    context.lineTo(13, 12);
    context.closePath();
    context.fill();
    // Hood and face, turned toward where the player looks.
    const fx = Math.cos(p.facing) * 4;
    const fy = Math.sin(p.facing) * 4;
    context.fillStyle = PALETTE.playerHood;
    context.beginPath();
    context.arc(0, -14, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerSkin;
    context.beginPath();
    context.arc(fx, -14 + fy, 6, 0, Math.PI * 2);
    context.fill();
    // Hatchet or spear in hand.
    context.strokeStyle = '#5a3a22';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(10, 0);
    context.lineTo(10 + Math.cos(p.facing) * 18, Math.sin(p.facing) * 18);
    context.stroke();
    if (state.gear.spear) {
      context.strokeStyle = '#c9c9d4';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(10 + Math.cos(p.facing) * 18, Math.sin(p.facing) * 18);
      context.lineTo(10 + Math.cos(p.facing) * 30, Math.sin(p.facing) * 30);
      context.stroke();
    } else {
      context.fillStyle = '#c9c9d4';
      context.beginPath();
      context.arc(10 + Math.cos(p.facing) * 20, Math.sin(p.facing) * 20, 5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
    // Swing arc, bright for the instant it lands.
    if (p.swingTimer > 0.22) {
      context.strokeStyle = 'rgba(242, 234, 216, 0.85)';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(p.x, p.y, state.gear.spear ? 120 : 90, p.swingAngle - PLAYER.swingArc, p.swingAngle + PLAYER.swingArc);
      context.stroke();
    }
  }

  function drawWolf(creature) {
    const flash = creature.flash > 0;
    const body = flash ? '#e8e8e8' : PALETTE.wolf;
    const dark = flash ? '#ffffff' : PALETTE.wolfDark;
    const bob = Math.sin(creature.walkPhase) * 2;
    context.save();
    context.translate(creature.x, creature.y + bob);
    context.rotate(Math.abs(creature.facing) > Math.PI / 2 ? Math.PI - creature.facing : -creature.facing);
    context.scale(Math.abs(creature.facing) > Math.PI / 2 ? -1 : 1, 1);
    context.fillStyle = body;
    context.beginPath();
    context.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(24, -6, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = dark;
    context.beginPath();
    context.moveTo(18, -14);
    context.lineTo(22, -24);
    context.lineTo(26, -14);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(28, -14);
    context.lineTo(32, -24);
    context.lineTo(34, -13);
    context.closePath();
    context.fill();
    context.strokeStyle = dark;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-24, -2);
    context.quadraticCurveTo(-36, -10, -34, 4);
    context.stroke();
    context.fillStyle = '#ffd23c';
    context.beginPath();
    context.arc(28, -8, 2.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawBat(creature) {
    const flap = Math.sin(creature.wobble * 2.4) * 0.9;
    context.save();
    context.translate(creature.x, creature.y);
    context.fillStyle = PALETTE.bat;
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(-14, -16 - flap * 10, -26, -4 - flap * 8);
    context.quadraticCurveTo(-12, 2, 0, 2);
    context.quadraticCurveTo(12, 2, 26, -4 - flap * 8);
    context.quadraticCurveTo(14, -16 - flap * 10, 0, 0);
    context.fill();
    context.beginPath();
    context.arc(0, -2, 7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ff6b81';
    context.beginPath();
    context.arc(-3, -3, 1.8, 0, Math.PI * 2);
    context.arc(3, -3, 1.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawDeer(creature) {
    const bob = Math.sin(creature.walkPhase) * 2;
    context.save();
    context.translate(creature.x, creature.y + bob);
    context.fillStyle = PALETTE.deer;
    context.beginPath();
    context.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(18, -14, 8, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.deerDark;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(14, -20);
    context.lineTo(10, -30);
    context.moveTo(14, -20);
    context.lineTo(18, -31);
    context.moveTo(20, -20);
    context.lineTo(24, -30);
    context.stroke();
    context.fillStyle = PALETTE.deerDark;
    context.beginPath();
    context.arc(24, -16, 2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawEntities(state) {
    const items = [];
    for (const node of state.nodes) if (node.amount > 0) items.push({ y: node.y, draw: () => drawNode(node) });
    for (const fire of state.fires) items.push({ y: fire.y, draw: () => drawFire(fire, state.elapsed) });
    for (const creature of state.creatures) {
      if (creature.kind === 'wolf') items.push({ y: creature.y, draw: () => drawWolf(creature) });
      else if (creature.kind === 'bat') items.push({ y: creature.y, draw: () => drawBat(creature) });
      else items.push({ y: creature.y, draw: () => drawDeer(creature) });
    }
    items.push({ y: state.player.y, draw: () => drawPlayer(state) });
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.t);
      text(f.text, f.x, f.y, 17, f.color, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawNode(node) {
    if (node.kind === 'tree') drawTree(node);
    else if (node.kind === 'rock') drawRock(node);
    else if (node.kind === 'bush') drawBush(node);
    else drawFlint(node);
  }

  function drawLighting(state) {
    const level = lightLevel(state.time);
    if (level > 0.97 && state.fires.length === 0 && !state.gear.torch) return;
    const alpha = state.phase === 'night' ? 0.62 : state.phase === 'dusk' ? 0.34 : state.phase === 'dawn' ? 0.12 : 0.05;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.fillStyle = `rgba(8, 12, 34, ${alpha})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, radius, strength) => {
      const sx = x - camera.x;
      const sy = y - camera.y;
      const g = lightCtx.createRadialGradient(sx, sy, 0, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
      lightCtx.fill();
    };
    for (const fire of state.fires) hole(fire.x, fire.y, 270 * fire.fuel + 60, 0.95);
    if (state.gear.torch) hole(state.player.x, state.player.y, 190, 0.85);
    hole(state.player.x, state.player.y, 95, 0.5);
    lightCtx.globalCompositeOperation = 'source-over';
    context.drawImage(light, 0, 0);
  }

  function drawRain(state) {
    if (state.raining <= 0) return;
    context.strokeStyle = PALETTE.rain;
    context.lineWidth = 1.5;
    context.beginPath();
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 173 + state.elapsed * 420) % (VIEW.width + 40)) - 20;
      const y = ((i * 97 + state.elapsed * 640) % (VIEW.height + 40)) - 20;
      context.moveTo(x, y);
      context.lineTo(x - 6, y + 16);
    }
    context.stroke();
  }

  function bar(x, y, width, height, fraction, color, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 2, y - 2, width + 4, height + 4);
    context.fillStyle = '#2a2f3a';
    context.fillRect(x, y, width, height);
    context.fillStyle = color;
    context.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    text(label, x + width + 10, y + height - 3, 15, PALETTE.text, 'left');
  }

  function drawHud(state, screen) {
    // Top-left: who you are and how you are doing.
    context.fillStyle = PALETTE.panel;
    context.fillRect(14, 12, 300, 86);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(14, 12, 300, 86);
    text('WREN · THE FORAGER', 26, 36, 16, PALETTE.panelEdge, 'left');
    bar(26, 46, 190, 14, state.health / 100, PALETTE.health, `${Math.ceil(state.health)} HP`);
    bar(26, 68, 190, 14, state.hunger / 100, PALETTE.hunger, `${Math.ceil(state.hunger)} FOOD`);

    // Top-center: the day and its sun.
    context.fillStyle = PALETTE.panel;
    context.fillRect(VIEW.width / 2 - 130, 12, 260, 62);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(VIEW.width / 2 - 130, 12, 260, 62);
    text(`DAY ${Math.min(state.day, 3)} OF 3 · ${state.phase.toUpperCase()}`, VIEW.width / 2, 36, 16, PALETTE.text, 'center');
    const trackX = VIEW.width / 2 - 100;
    const trackW = 200;
    const frac = state.time / 96;
    context.strokeStyle = PALETTE.muted;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(trackX, 58);
    context.lineTo(trackX + trackW, 58);
    context.stroke();
    const orbX = trackX + frac * trackW;
    const isNight = state.phase === 'night';
    context.fillStyle = isNight ? '#d8d8e8' : '#ffd23c';
    context.beginPath();
    context.arc(orbX, 58, 8, 0, Math.PI * 2);
    context.fill();
    if (isNight) {
      context.fillStyle = 'rgba(8,12,34,0.7)';
      context.beginPath();
      context.arc(orbX + 4, 55, 7, 0, Math.PI * 2);
      context.fill();
    }

    // Top-right: the run's tally.
    context.fillStyle = PALETTE.panel;
    context.fillRect(VIEW.width - 214, 12, 200, 86);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(VIEW.width - 214, 12, 200, 86);
    text(`SCORE ${state.score}`, VIEW.width - 26, 36, 16, PALETTE.text, 'right');
    text(`Wolves & bats driven off: ${state.kills}`, VIEW.width - 26, 60, 14, PALETTE.muted, 'right');
    text(`Gathered: ${state.gathered} · Built: ${state.built}`, VIEW.width - 26, 82, 14, PALETTE.muted, 'right');

    // Objective line under the day panel.
    const objective = state.fires.length === 0 && state.phase !== 'night'
      ? 'Gather wood + stone, then press 2 to build a campfire before dusk.'
      : state.phase === 'night'
        ? 'Night: stay in the firelight. Eat (Q) when hunger runs low.'
        : state.gear.spear ? 'Survive to dawn. The Vale rewards the patient.' : 'Gather flint — a spear (3) keeps the wolves honest.';
    text(objective, VIEW.width / 2, 96, 16, '#ffe9a8', 'center');

    // Toasts.
    let ty = 118;
    for (const toast of state.toasts) {
      context.globalAlpha = Math.min(1, toast.t);
      text(toast.text, VIEW.width / 2, ty, 16, PALETTE.text, 'center');
      context.globalAlpha = 1;
      ty += 22;
    }

    // Bottom-left: the satchel.
    const slotW = 86;
    const slots = INV_LABELS.length;
    context.fillStyle = PALETTE.panel;
    context.fillRect(14, VIEW.height - 64, slots * slotW + 16, 50);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(14, VIEW.height - 64, slots * slotW + 16, 50);
    INV_LABELS.forEach((slot, i) => {
      const x = 26 + i * slotW;
      context.fillStyle = slot.color;
      context.beginPath();
      context.arc(x + 8, VIEW.height - 40, 7, 0, Math.PI * 2);
      context.fill();
      text(slot.name, x + 20, VIEW.height - 44, 13, PALETTE.muted, 'left');
      text(String(state.inv[slot.key]), x + 20, VIEW.height - 22, 18, PALETTE.text, 'left');
    });

    // Bottom-right: the craft bench.
    const cardW = 148;
    const cardH = 56;
    const startX = VIEW.width - 14 - RECIPES.length * (cardW + 8);
    RECIPES.forEach((recipe, i) => {
      const x = startX + i * (cardW + 8);
      const y = VIEW.height - 70;
      const affordable = canCraftLocal(state, recipe);
      context.fillStyle = affordable ? 'rgba(216, 178, 92, 0.22)' : PALETTE.panel;
      context.fillRect(x, y, cardW, cardH);
      context.strokeStyle = affordable ? PALETTE.panelEdge : 'rgba(184,176,154,0.4)';
      context.lineWidth = affordable ? 2 : 1;
      context.strokeRect(x, y, cardW, cardH);
      text(`[${recipe.key}] ${recipe.name}`, x + 8, y + 20, 14, affordable ? '#ffe9a8' : PALETTE.text, 'left');
      text(costText(recipe) + (recipe.needsFire ? ' · at fire' : ''), x + 8, y + 40, 12, PALETTE.muted, 'left');
    });
    text('WASD move · Space/click swing · Q eat · 1–4 craft · P pause', VIEW.width - 14, VIEW.height - 82, 13, PALETTE.muted, 'right');
    if (screen === SCREEN_PLAY && state.player.hurtFlash > 0) {
      context.fillStyle = `rgba(229, 83, 75, ${state.player.hurtFlash * 0.35})`;
      context.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function canCraftLocal(state, recipe) {
    for (const item of Object.keys(recipe.cost)) {
      if ((state.inv[item] ?? 0) < recipe.cost[item]) return false;
    }
    if (recipe.id === 'torch' && state.gear.torch) return false;
    if (recipe.id === 'spear' && state.gear.spear) return false;
    if (recipe.needsFire) {
      let near = false;
      for (const fire of state.fires) {
        if (Math.hypot(fire.x - state.player.x, fire.y - state.player.y) < 130) near = true;
      }
      if (!near) return false;
    }
    return true;
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(8, 12, 20, 0.55)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, VIEW.width / 2, y + 62, 44, accent || PALETTE.text, 'center');
    lines.forEach((line, i) => {
      text(line, VIEW.width / 2, y + 108 + i * 30, 19, PALETTE.muted, 'center');
    });
    text(prompt, VIEW.width / 2, y + height - 28, 20, PALETTE.panelEdge, 'center');
  }

  /** Paint one frame: the Vale, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    updateCamera(state.player);
    context.save();
    context.translate(-camera.x, -camera.y);
    drawGround(state);
    drawEntities(state);
    context.restore();
    drawLighting(state);
    drawRain(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('EMBERFALL VALE', [
        'A forager, a valley, three days. Gather by day,',
        'build a fire before dusk, and do not let the night eat you.',
        'Chop trees, mine stone, pick berries, find flint.',
        `Best run so far: ${best} day${best === 1 ? '' : 's'}.`,
      ], 'Click or press Space to begin', '#ffd23c');
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, screen);
      drawPanel('PAUSED', ['The Vale waits. The wolves do not hurry.'], 'Press P or Space to keep going');
    } else if (screen === SCREEN_OVER) {
      drawHud(state, screen);
      drawPanel('THE VALE CLAIMS YOU', [
        `You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} and gathered ${state.gathered} things.`,
        'The fire goes out. The valley keeps your satchel.',
      ], 'Press Space to try again');
    } else if (screen === SCREEN_WIN) {
      drawHud(state, screen);
      drawPanel('YOU SURVIVED THE VALE', [
        'Three days, three nights, and Wren walks out',
        `with ${state.gathered} gatherings and ${state.kills} creatures driven off.`,
      ], 'Press Space to play again', '#ffd23c');
    } else {
      drawHud(state, screen);
    }
  }

  return { draw, camera };
}
