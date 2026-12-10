import type {
  ActiveJob,
  Bullet,
  Car,
  DestructibleProp,
  FloatingText,
  NpcSpeechBubble,
  Particle,
  Pedestrian,
  Player,
  PoliceCar,
  RandomEvent,
  ShockwaveRing,
  SkidMark,
  TrafficCone,
  WeaponId,
  WeaponPickup,
  WorldMark,
} from './types.ts';
import {
  BEACH_PROPS,
  BEACH_SAND_X,
  BUILDINGS,
  HIDEOUT_ZONES,
  JOB_PADS,
  OCEAN_X,
  PARK_RECT,
  ROAD_H,
  ROAD_V,
  ROAD_WIDTH,
  ROOFTOP_DECK,
  SHOP_PAD,
  SIDEWALK_PAD,
  STREETLAMPS,
  TREES,
  WORLD_H,
  WORLD_W,
} from './world.ts';

export interface RenderState {
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  timeSec: number;
  timeOfDay: number;
  apartmentTier: number;
  carTier: number;
  outfitColor: string;
  capColor: string;
  player: Player;
  cars: Car[];
  police: PoliceCar[];
  pedestrians: Pedestrian[];
  cones: TrafficCone[];
  destructibles: DestructibleProp[];
  weaponPickups: WeaponPickup[];
  worldMarks: WorldMark[];
  shockwaves: ShockwaveRing[];
  skids: SkidMark[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  activeJob: ActiveJob | null;
  randomEvent: RandomEvent | null;
  wantedLevel: number;
  npcBubble: NpcSpeechBubble | null;
  bullets: Bullet[];
  activeWeapon: WeaponId;
  punchFlashTimer: number;
  playerDyingTimer: number;
}

function getNightAmount(timeOfDay: number): number {
  // 0.0 = midnight, 0.25 = 6am, 0.5 = noon, 0.75 = 6pm
  const sun = Math.sin((timeOfDay - 0.25) * Math.PI * 2);
  // sun in [-1, 1]; night when sun < 0.15
  return Math.min(1, Math.max(0, (-sun + 0.15) / 0.85));
}

function getSunsetAmount(timeOfDay: number): number {
  const distDawn = Math.abs(timeOfDay - 0.27);
  const distDusk = Math.abs(timeOfDay - 0.77);
  const nearest = Math.min(distDawn, distDusk);
  return Math.max(0, 1 - nearest / 0.11);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  state: RenderState,
) {
  const { cameraX, cameraY, shakeX, shakeY, timeSec, timeOfDay } = state;
  const night = getNightAmount(timeOfDay);
  const sunset = getSunsetAmount(timeOfDay);

  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, viewW, viewH);

  // Camera transform
  ctx.translate(
    Math.round(viewW / 2 - cameraX + shakeX),
    Math.round(viewH / 2 - cameraY + shakeY),
  );

  // 1. Base City Grass / Ground
  ctx.fillStyle = '#65a30d';
  ctx.fillRect(0, 0, BEACH_SAND_X, WORLD_H);

  // Subtle cartoon grass checkerboard stripes
  ctx.fillStyle = '#70b312';
  for (let gx = 0; gx < BEACH_SAND_X; gx += 120) {
    for (let gy = 0; gy < WORLD_H; gy += 120) {
      if (((gx / 120 + gy / 120) | 0) % 2 === 0) {
        ctx.fillRect(gx, gy, 120, 120);
      }
    }
  }

  // 2. Beach Sand & Animated Ocean
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(BEACH_SAND_X, 0, OCEAN_X - BEACH_SAND_X, WORLD_H);
  // Sand texture dots
  ctx.fillStyle = '#f59e0b33';
  for (let sy = 40; sy < WORLD_H; sy += 70) {
    ctx.beginPath();
    ctx.arc(BEACH_SAND_X + 60 + ((sy * 17) % 180), sy, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ocean water
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(OCEAN_X, 0, WORLD_W - OCEAN_X, WORLD_H);

  // Animated seafoam shoreline
  const waveShift = Math.sin(timeSec * 2.1) * 12;
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(OCEAN_X + 20 + waveShift, 0);
  for (let wy = 0; wy <= WORLD_H; wy += 45) {
    const ripple = Math.sin(wy * 0.03 + timeSec * 2.5) * 10;
    ctx.lineTo(OCEAN_X + 16 + ripple, wy);
  }
  ctx.lineTo(WORLD_W, WORLD_H);
  ctx.lineTo(WORLD_W, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let wy = 0; wy <= WORLD_H; wy += 30) {
    const ripple = Math.sin(wy * 0.035 + timeSec * 2.5) * 10;
    const x = OCEAN_X + 8 + ripple;
    if (wy === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();

  // 3. Central City Park Lawn & Winding Paths
  ctx.fillStyle = '#4ade80';
  drawRoundedRect(ctx, PARK_RECT.x, PARK_RECT.y, PARK_RECT.w, PARK_RECT.h, 24);
  ctx.fill();
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Park walkways
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(PARK_RECT.x + PARK_RECT.w / 2 - 22, PARK_RECT.y + 8, 44, PARK_RECT.h - 16);
  ctx.fillRect(PARK_RECT.x + 8, PARK_RECT.y + PARK_RECT.h / 2 - 20, PARK_RECT.w - 16, 40);
  ctx.beginPath();
  ctx.arc(PARK_RECT.x + PARK_RECT.w / 2, PARK_RECT.y + PARK_RECT.h / 2, 58, 0, Math.PI * 2);
  ctx.fill();

  // Park flowers
  const flowerColors = ['#fb7185', '#facc15', '#c084fc', '#38bdf8'];
  for (let i = 0; i < 16; i++) {
    const fx = PARK_RECT.x + 35 + ((i * 89) % (PARK_RECT.w - 70));
    const fy = PARK_RECT.y + 35 + ((i * 53) % (PARK_RECT.h - 70));
    if (Math.hypot(fx - 1170, fy - 492) < 75) continue;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Sidewalks & Roads
  // Sidewalks first
  ctx.fillStyle = '#cbd5e1';
  for (const ry of ROAD_H) {
    ctx.fillRect(0, ry - ROAD_WIDTH / 2 - SIDEWALK_PAD, BEACH_SAND_X + 20, ROAD_WIDTH + SIDEWALK_PAD * 2);
  }
  for (const rx of ROAD_V) {
    ctx.fillRect(rx - ROAD_WIDTH / 2 - SIDEWALK_PAD, 0, ROAD_WIDTH + SIDEWALK_PAD * 2, WORLD_H);
  }

  // Road asphalt
  ctx.fillStyle = '#334155';
  for (const ry of ROAD_H) {
    ctx.fillRect(0, ry - ROAD_WIDTH / 2, BEACH_SAND_X + 20, ROAD_WIDTH);
  }
  for (const rx of ROAD_V) {
    ctx.fillRect(rx - ROAD_WIDTH / 2, 0, ROAD_WIDTH, WORLD_H);
  }

  // Curb borders
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  for (const ry of ROAD_H) {
    ctx.beginPath();
    ctx.moveTo(0, ry - ROAD_WIDTH / 2);
    ctx.lineTo(BEACH_SAND_X + 20, ry - ROAD_WIDTH / 2);
    ctx.moveTo(0, ry + ROAD_WIDTH / 2);
    ctx.lineTo(BEACH_SAND_X + 20, ry + ROAD_WIDTH / 2);
    ctx.stroke();
  }

  // Dashed lane lines
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 22]);
  for (const ry of ROAD_H) {
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(BEACH_SAND_X, ry);
    ctx.stroke();
  }
  for (const rx of ROAD_V) {
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, WORLD_H);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Intersections & Zebra Crosswalks
  for (const rx of ROAD_V) {
    for (const ry of ROAD_H) {
      ctx.fillStyle = '#3b495e';
      ctx.fillRect(rx - ROAD_WIDTH / 2 + 2, ry - ROAD_WIDTH / 2 + 2, ROAD_WIDTH - 4, ROAD_WIDTH - 4);
      ctx.fillStyle = '#f1f5f9';
      for (let s = -46; s <= 38; s += 20) {
        ctx.fillRect(rx + s, ry - ROAD_WIDTH / 2 - 14, 10, 12);
        ctx.fillRect(rx + s, ry + ROAD_WIDTH / 2 + 2, 10, 12);
        ctx.fillRect(rx - ROAD_WIDTH / 2 - 14, ry + s, 12, 10);
        ctx.fillRect(rx + ROAD_WIDTH / 2 + 2, ry + s, 12, 10);
      }
    }
  }

  // 5. Tire Skid Marks
  for (const skid of state.skids) {
    ctx.strokeStyle = `rgba(15, 23, 42, ${skid.alpha * 0.45})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(skid.x1, skid.y1);
    ctx.lineTo(skid.x2, skid.y2);
    ctx.stroke();
  }

  // 5b. Rooftop Access Deck (walkable terrace with stairs for Bazooka pickup)
  drawRooftopDeck(ctx);

  // 5c. Scorch & Wall Bullet Marks on ground
  for (const mark of state.worldMarks) {
    ctx.save();
    ctx.globalAlpha = mark.alpha;
    if (mark.kind === 'scorch') {
      const grad = ctx.createRadialGradient(mark.x, mark.y, 4, mark.x, mark.y, mark.radius);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
      grad.addColorStop(0.6, 'rgba(30, 41, 59, 0.35)');
      grad.addColorStop(1, 'rgba(30, 41, 59, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, mark.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(mark.x, mark.y, mark.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Hideout Zones (Alley Garage & Park Gazebo)
  for (const hz of HIDEOUT_ZONES) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 7. Job Pads, Shop Pad & Weapon Pickups
  drawPad(ctx, SHOP_PAD.x, SHOP_PAD.y, '#10b981', 'SHOP [E]', timeSec);
  for (const pad of JOB_PADS) {
    drawPad(ctx, pad.x, pad.y, pad.color, pad.label.toUpperCase(), timeSec);
  }
  for (const wp of state.weaponPickups) {
    if (wp.available) {
      drawWeaponPickup(ctx, wp, timeSec);
    }
  }

  // Active Job Ground Marker
  if (state.activeJob) {
    const target = state.activeJob.phase === 'pickup' ? state.activeJob.pickup : state.activeJob.dropoff;
    const pulse = 36 + Math.sin(timeSec * 6) * 8;
    ctx.save();
    ctx.strokeStyle = state.activeJob.phase === 'pickup' ? '#facc15' : '#22c55e';
    ctx.fillStyle = state.activeJob.phase === 'pickup' ? 'rgba(250, 204, 21, 0.22)' : 'rgba(34, 197, 94, 0.24)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const label = state.activeJob.phase === 'pickup' ? 'PICK UP' : 'DROP OFF';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeText(label, target.x, target.y - 46);
    ctx.fillText(label, target.x, target.y - 46);
    ctx.restore();
  }

  // Random Event World Visuals (Street Race / Lost Wallet)
  if (state.randomEvent && state.randomEvent.type !== 'sale') {
    const ev = state.randomEvent;
    const pulse = 34 + Math.sin(timeSec * 6.5) * 7;
    ctx.save();
    if (ev.type === 'race') {
      const color = ev.phase === 'ready' ? '#06b6d4' : '#f43f5e';
      ctx.strokeStyle = color;
      ctx.fillStyle = ev.phase === 'ready' ? 'rgba(6, 182, 212, 0.22)' : 'rgba(244, 63, 94, 0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(ev.target.x, ev.target.y, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const cpLabel =
        ev.phase === 'ready'
          ? 'RACE START'
          : (ev.checkpointIndex ?? 0) + 1 >= (ev.checkpoints?.length ?? 3)
          ? 'FINISH!'
          : `CHECKPOINT ${(ev.checkpointIndex ?? 0) + 1}/${ev.checkpoints?.length ?? 3}`;

      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(cpLabel, ev.target.x, ev.target.y - 45);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(cpLabel, ev.target.x, ev.target.y - 45);
    } else if (ev.type === 'wallet') {
      ctx.strokeStyle = ev.phase === 'ready' ? '#facc15' : '#22c55e';
      ctx.fillStyle = ev.phase === 'ready' ? 'rgba(250, 204, 21, 0.22)' : 'rgba(34, 197, 94, 0.22)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ev.target.x, ev.target.y, pulse * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (ev.phase === 'ready') {
        // Cartoon leather wallet icon
        ctx.translate(ev.target.x, ev.target.y + Math.sin(timeSec * 4) * 3);
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        drawRoundedRect(ctx, -12, -9, 24, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(2, -3, 10, 6);
        ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeText('LOST WALLET', 0, -20);
        ctx.fillStyle = '#fef08a';
        ctx.fillText('LOST WALLET', 0, -20);
      } else {
        // Waiting wallet owner
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        drawRoundedRect(ctx, ev.target.x - 8, ev.target.y - 10, 16, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(ev.target.x, ev.target.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeText('RETURN WALLET', ev.target.x, ev.target.y - 26);
        ctx.fillStyle = '#4ade80';
        ctx.fillText('RETURN WALLET', ev.target.x, ev.target.y - 26);
      }
    }
    ctx.restore();
  }

  // 8. Beach Props & Fountain
  for (const prop of BEACH_PROPS) {
    drawBeachProp(ctx, prop, timeSec);
  }

  // 9. Traffic Cones & Destructible Props (bins, fences)
  for (const cone of state.cones) {
    drawCone(ctx, cone);
  }
  for (const prop of state.destructibles) {
    if (!prop.broken) {
      drawDestructibleProp(ctx, prop);
    }
  }

  // 10. Pedestrians
  for (const ped of state.pedestrians) {
    if (ped.state !== 'dead') {
      drawPedestrian(ctx, ped);
    }
  }

  // 11. Cars, Rival Racer & Police Cars
  for (const car of state.cars) {
    const isPlayerCar = car.id === state.player.inCarId;
    drawCar(ctx, car, night, isPlayerCar, car.isPlayerOwned ? state.carTier : 0);
  }
  if (state.randomEvent?.type === 'race' && state.randomEvent.rival) {
    const r = state.randomEvent.rival;
    drawCar(
      ctx,
      {
        id: 'rival_car',
        x: r.x,
        y: r.y,
        vx: 0,
        vy: 0,
        angle: r.angle,
        speed: r.speed,
        steerAngle: 0,
        color: '#a855f7',
        accentColor: '#fef08a',
        kind: 'coupe',
        isPlayerOwned: true,
        hp: 100,
        maxHp: 100,
        spinTimer: 0,
        bounceTimer: 0,
      },
      night,
      false,
      2,
    );
  }
  for (const cop of state.police) {
    drawPoliceCar(ctx, cop, night, timeSec);
  }

  // Cartoon Bullets & Rockets
  for (const b of state.bullets) {
    drawCartoonBullet(ctx, b);
  }

  // 12. Player (when on foot)
  if (!state.player.inCarId) {
    drawPlayerCharacter(
      ctx,
      state.player,
      state.outfitColor,
      state.capColor,
      state.activeWeapon,
      state.punchFlashTimer,
      state.playerDyingTimer,
    );
  }

  // 13. Buildings (with cartoon drop shadow, awning, roof details & night windows)
  for (const b of BUILDINGS) {
    drawBuilding(ctx, b, night, state.apartmentTier);
  }

  // Wall Bullet Marks drawn cleanly over building edges
  for (const mark of state.worldMarks) {
    if (mark.kind !== 'bullet') continue;
    ctx.save();
    ctx.globalAlpha = mark.alpha;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, mark.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 14. Trees (rendered above ground/cars for cozy canopy depth)
  for (const tree of TREES) {
    drawTree(ctx, tree, timeSec);
  }

  // 15. Shockwave Rings & Particles
  for (const ring of state.shockwaves) {
    const alpha = Math.max(0, ring.life / ring.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(2, 8 * alpha);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'star') {
      drawStar(ctx, p.x, p.y, 5, p.size, p.size * 0.45);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 16. World-Space Floating Texts
  for (const ft of state.floatingTexts) {
    const alpha = Math.min(1, ft.life / ft.maxLife + 0.25);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 16px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // 16b. NPC Gemini Speech Bubble
  if (state.npcBubble && state.npcBubble.timer > 0) {
    const speaker = state.pedestrians.find((p) => p.id === state.npcBubble?.pedId);
    if (speaker) {
      drawNpcSpeechBubble(ctx, speaker.x, speaker.y - 26, state.npcBubble);
    }
  }

  // 17. Streetlamps & Day/Night Ambient Lighting Overlay
  if (sunset > 0.05) {
    ctx.fillStyle = `rgba(251, 146, 60, ${sunset * 0.16})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
  if (night > 0.04) {
    ctx.fillStyle = `rgba(15, 23, 42, ${night * 0.56})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Warm streetlamp pools
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const lamp of STREETLAMPS) {
      const grad = ctx.createRadialGradient(lamp.x, lamp.y, 6, lamp.x, lamp.y, 115);
      grad.addColorStop(0, `rgba(253, 224, 71, ${0.42 * night})`);
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 115, 0, Math.PI * 2);
      ctx.fill();
    }

    // Car headlights at night
    for (const car of state.cars) {
      if (Math.hypot(car.vx, car.vy) > 10 || car.id === state.player.inCarId) {
        drawHeadlights(ctx, car.x, car.y, car.angle, night);
      }
    }
    for (const cop of state.police) {
      drawHeadlights(ctx, cop.x, cop.y, cop.angle, night);
    }
    ctx.restore();
  }

  // Streetlamp posts (always visible)
  for (const lamp of STREETLAMPS) {
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = night > 0.25 ? '#fef08a' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 18. Offscreen Mission & Event Direction Arrows (Screen-Space)
  if (state.activeJob) {
    const target = state.activeJob.phase === 'pickup' ? state.activeJob.pickup : state.activeJob.dropoff;
    drawOffscreenArrow(
      ctx,
      viewW,
      viewH,
      cameraX,
      cameraY,
      target.x,
      target.y,
      state.activeJob.phase === 'pickup' ? '#facc15' : '#22c55e',
    );
  }
  if (state.randomEvent && state.randomEvent.type !== 'sale') {
    const ev = state.randomEvent;
    drawOffscreenArrow(
      ctx,
      viewW,
      viewH,
      cameraX,
      cameraY,
      ev.target.x,
      ev.target.y,
      ev.type === 'race' ? '#06b6d4' : '#facc15',
    );
  }
}

function drawOffscreenArrow(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  cameraX: number,
  cameraY: number,
  tx: number,
  ty: number,
  color: string,
) {
  const sx = viewW / 2 + (tx - cameraX);
  const sy = viewH / 2 + (ty - cameraY);
  const pad = 64;
  if (sx < pad || sx > viewW - pad || sy < pad || sy > viewH - pad) {
    const ang = Math.atan2(sy - viewH / 2, sx - viewW / 2);
    const ax = Math.min(viewW - pad, Math.max(pad, viewW / 2 + Math.cos(ang) * (viewW * 0.42)));
    const ay = Math.min(viewH - pad, Math.max(pad, viewH / 2 + Math.sin(ang) * (viewH * 0.38)));
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  label: string,
  timeSec: number,
) {
  const bob = Math.sin(timeSec * 3.5) * 3;
  ctx.save();
  ctx.fillStyle = `${color}33`;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.5;
  drawRoundedRect(ctx, x - 34, y - 24, 68, 48, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(label, x, y - 30 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, x, y - 30 + bob);
  ctx.restore();
}

function drawHeadlights(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, night: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(18, 0, 175, 0);
  grad.addColorStop(0, `rgba(254, 249, 195, ${0.42 * night})`);
  grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(18, -12);
  ctx.lineTo(175, -52);
  ctx.lineTo(175, 52);
  ctx.lineTo(18, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBuilding(
  ctx: CanvasRenderingContext2D,
  b: (typeof BUILDINGS)[number],
  night: number,
  apartmentTier: number,
) {
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  drawRoundedRect(ctx, b.x + 10, b.y + 12, b.w, b.h, 14);
  ctx.fill();

  // Building body
  let roof = b.roofColor;
  let trim = b.trimColor;
  if (b.kind === 'apartment') {
    if (apartmentTier === 1) {
      roof = '#14b8a6';
      trim = '#ccfbf1';
    } else if (apartmentTier === 2) {
      roof = '#7c3aed';
      trim = '#fef08a';
    }
  }

  ctx.fillStyle = trim;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.stroke();

  // Roof bevel
  ctx.fillStyle = roof;
  drawRoundedRect(ctx, b.x + 12, b.y + 12, b.w - 24, b.h - 28, 10);
  ctx.fill();
  ctx.stroke();

  // Roof windows / skylights
  const cols = Math.max(2, Math.floor((b.w - 48) / 42));
  for (let i = 0; i < cols; i++) {
    const wx = b.x + 28 + i * 42;
    const wy = b.y + 28;
    ctx.fillStyle = night > 0.25 ? '#fde047' : '#bae6fd';
    drawRoundedRect(ctx, wx, wy, 24, 18, 4);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Awning on south face
  if (b.awningColor) {
    ctx.fillStyle = b.awningColor;
    drawRoundedRect(ctx, b.x + 24, b.y + b.h - 14, b.w - 48, 16, 5);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Penthouse helipad / pool detail on apartment tier 2
  if (b.kind === 'apartment' && apartmentTier === 2) {
    ctx.fillStyle = '#38bdf8';
    drawRoundedRect(ctx, b.x + b.w - 72, b.y + b.h - 68, 44, 28, 6);
    ctx.fill();
    ctx.stroke();
  }

  // Hospital red medical cross on roof
  if (b.kind === 'hospital') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(b.x + b.w / 2 - 7, b.y + 48, 14, 34);
    ctx.fillRect(b.x + b.w / 2 - 17, b.y + 58, 34, 14);
  }

  // Gun shop crosshair badge on roof
  if (b.kind === 'gunshop') {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(b.x + b.w / 2, b.y + 62, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x + b.w / 2 - 17, b.y + 62);
    ctx.lineTo(b.x + b.w / 2 + 17, b.y + 62);
    ctx.moveTo(b.x + b.w / 2, b.y + 45);
    ctx.lineTo(b.x + b.w / 2, b.y + 79);
    ctx.stroke();
  }

  // Sign label
  ctx.font = '800 13px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.strokeText(b.name, b.x + b.w / 2, b.y + b.h / 2 + 16);
  ctx.fillText(b.name, b.x + b.w / 2, b.y + b.h / 2 + 16);

  ctx.restore();
}

function drawTree(ctx: CanvasRenderingContext2D, tree: (typeof TREES)[number], timeSec: number) {
  const sway = Math.sin(timeSec * 1.8 + tree.swayOffset) * 2.5;
  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.arc(tree.x + 8, tree.y + 10, tree.radius, 0, Math.PI * 2);
  ctx.fill();

  if (tree.kind === 'palm') {
    ctx.translate(tree.x + sway, tree.y);
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3 + sway * 0.02);
      ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(tree.radius * 0.52, 0, tree.radius * 0.56, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tree.x + sway, tree.y, tree.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(tree.x + sway - 6, tree.y - 6, tree.radius * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBeachProp(ctx: CanvasRenderingContext2D, prop: (typeof BEACH_PROPS)[number], timeSec: number) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  if (prop.kind === 'umbrella') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.beginPath();
    ctx.arc(5, 6, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = prop.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 21, 0, Math.PI / 3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 21, Math.PI, Math.PI + Math.PI / 3);
    ctx.closePath();
    ctx.fill();
  } else if (prop.kind === 'towel') {
    ctx.fillStyle = prop.color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -18, -10, 36, 20, 4);
    ctx.fill();
    ctx.stroke();
  } else if (prop.kind === 'bench') {
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -18, -6, 36, 12, 3);
    ctx.fill();
    ctx.stroke();
  } else if (prop.kind === 'fountain') {
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    const spray = 8 + Math.sin(timeSec * 6) * 3;
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, 0, spray, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'hideout') {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, -44, -28, 88, 56, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIDEOUT', 0, 4);
  }
  ctx.restore();
}

function drawCone(ctx: CanvasRenderingContext2D, cone: TrafficCone) {
  ctx.save();
  ctx.translate(cone.x, cone.y);
  ctx.rotate(cone.angle);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.arc(2, 3, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -7, -7, 14, 14, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRooftopDeck(ctx: CanvasRenderingContext2D) {
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  drawRoundedRect(ctx, ROOFTOP_DECK.x + 8, ROOFTOP_DECK.y + 8, ROOFTOP_DECK.w, ROOFTOP_DECK.h, 10);
  ctx.fill();

  // Stairs ramp on left side
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, ROOFTOP_DECK.x - 24, ROOFTOP_DECK.y + 32, 26, 46, 4);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(ROOFTOP_DECK.x - 20 + i * 5, ROOFTOP_DECK.y + 34);
    ctx.lineTo(ROOFTOP_DECK.x - 20 + i * 5, ROOFTOP_DECK.y + 76);
    ctx.stroke();
  }

  // Concrete rooftop surface
  ctx.fillStyle = '#64748b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, ROOFTOP_DECK.x, ROOFTOP_DECK.y, ROOFTOP_DECK.w, ROOFTOP_DECK.h, 10);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  drawRoundedRect(ctx, ROOFTOP_DECK.x + 8, ROOFTOP_DECK.y + 8, ROOFTOP_DECK.w - 16, ROOFTOP_DECK.h - 16, 6);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('ROOFTOP', ROOFTOP_DECK.x + ROOFTOP_DECK.w / 2, ROOFTOP_DECK.y + 22);
  ctx.restore();
}

function drawWeaponPickup(ctx: CanvasRenderingContext2D, wp: WeaponPickup, timeSec: number) {
  const bob = Math.sin(timeSec * 4.2 + wp.x * 0.02) * 3;
  const glowColor =
    wp.weapon === 'bazooka' ? '#f97316' : wp.weapon === 'uzi' ? '#c084fc' : '#38bdf8';

  ctx.save();
  ctx.translate(wp.x, wp.y);

  // Glowing ground ring
  ctx.fillStyle = `${glowColor}33`;
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 22 + Math.sin(timeSec * 5) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (wp.source === 'crate') {
    // Cartoon wooden supply crate
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, -13, -13 + bob * 0.4, 26, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    drawStar(ctx, 0, bob * 0.4, 5, 7, 3.2);
    ctx.fill();
  } else {
    ctx.translate(0, bob);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    if (wp.weapon === 'handgun') {
      ctx.fillStyle = '#e2e8f0';
      drawRoundedRect(ctx, -9, -5, 18, 6, 2);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -8, -1, 6, 9, 2);
      ctx.fill();
      ctx.stroke();
    } else if (wp.weapon === 'uzi') {
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, -11, -5, 22, 7, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      drawRoundedRect(ctx, -3, 1, 5, 10, 1);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#15803d';
      drawRoundedRect(ctx, -15, -5, 30, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      drawRoundedRect(ctx, 10, -4, 7, 8, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(wp.label.toUpperCase(), 0, -24);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(wp.label.toUpperCase(), 0, -24);
  ctx.restore();
}

function drawDestructibleProp(ctx: CanvasRenderingContext2D, prop: DestructibleProp) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.angle);
  if (prop.kind === 'bin') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.arc(2, 3, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    drawRoundedRect(ctx, -22, -4, 48, 12, 3);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    drawRoundedRect(ctx, -24, -6, 48, 12, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-20, -4, 10, 8);
    ctx.fillRect(-5, -4, 10, 8);
    ctx.fillRect(10, -4, 10, 8);
  }
  ctx.restore();
}

function drawPedestrian(ctx: CanvasRenderingContext2D, ped: Pedestrian) {
  const dyingProgress = ped.state === 'dying' ? Math.max(0, ped.deathTimer / 0.85) : 1;
  ctx.save();
  ctx.translate(ped.x, ped.y);
  if (ped.state === 'dying') {
    ctx.globalAlpha = dyingProgress;
    ctx.scale(0.55 + 0.45 * dyingProgress, 0.55 + 0.45 * dyingProgress);
  }
  ctx.rotate(ped.angle);

  const swing = Math.sin(ped.walkPhase) * 3;
  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.arc(2, 3, 10, 0, Math.PI * 2);
  ctx.fill();

  // Shoulders / Shirt
  ctx.fillStyle = ped.shirtColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, -6, -10 + swing * 0.25, 12, 20, 5);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = ped.skinColor;
  ctx.beginPath();
  ctx.arc(2, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = ped.hairColor;
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, Math.PI * 0.45, Math.PI * 1.55);
  ctx.fill();

  ctx.restore();

  if (ped.state !== 'dying' && ped.exclaimTimer > 0) {
    ctx.save();
    const text = ped.exclaimText || '!';
    const width = Math.max(18, text.length * 7 + 10);
    ctx.fillStyle = ped.state === 'fight' ? '#fecaca' : '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, ped.x - width / 2, ped.y - 30, width, 18, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.font = '800 10px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, ped.x, ped.y - 17);
    ctx.restore();
  }
}

function drawNpcSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bubble: NpcSpeechBubble,
) {
  ctx.save();
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  const words = bubble.text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  const maxLineW = 190;
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxLineW && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  if (lines.length === 0) lines.push('...');

  const lineH = 16;
  const padX = 11;
  const padY = 8;
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width), 36);
  const boxW = textW + padX * 2;
  const boxH = lines.length * lineH + padY * 2;
  const bx = Math.max(16, Math.min(WORLD_W - boxW - 16, x - boxW / 2));
  const by = Math.max(16, y - boxH - 8);

  ctx.fillStyle = bubble.isError ? '#fee2e2' : '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  // Speech tail
  ctx.beginPath();
  ctx.moveTo(x - 6, by + boxH - 1);
  ctx.lineTo(x, by + boxH + 8);
  ctx.lineTo(x + 6, by + boxH - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cover tail seam
  ctx.fillRect(x - 5, by + boxH - 3, 10, 4);

  ctx.fillStyle = bubble.isError ? '#991b1b' : '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  lines.forEach((line, idx) => {
    ctx.fillText(line, bx + boxW / 2, by + padY + idx * lineH);
  });
  ctx.restore();
}

function drawPlayerCharacter(
  ctx: CanvasRenderingContext2D,
  player: Player,
  outfitColor: string,
  capColor: string,
  activeWeapon: WeaponId,
  punchFlashTimer: number,
  playerDyingTimer: number,
) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (playerDyingTimer > 0) {
    const progress = Math.max(0, playerDyingTimer / 0.95);
    ctx.globalAlpha = progress;
    ctx.scale(0.5 + 0.5 * progress, 0.5 + 0.5 * progress);
    ctx.rotate(player.angle + (1 - progress) * 14);
  } else if (player.spinTimer > 0) {
    ctx.rotate(player.spinTimer * 12);
  } else {
    ctx.rotate(player.angle);
  }

  const moving = Math.hypot(player.vx, player.vy) > 12;
  const bob = moving ? Math.sin(player.walkCycle) * 3 : 0;

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.arc(3, 4, 13, 0, Math.PI * 2);
  ctx.fill();

  // Held weapon or punch glove
  if (punchFlashTimer > 0) {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(17, 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(13, 2, 14, -0.7, 0.8);
    ctx.stroke();
  } else if (activeWeapon === 'handgun') {
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 8, 3, 12, 5, 2);
    ctx.fill();
    ctx.stroke();
  } else if (activeWeapon === 'uzi') {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 7, 2, 16, 6, 2);
    ctx.fill();
    ctx.stroke();
  } else if (activeWeapon === 'bazooka') {
    ctx.fillStyle = '#15803d';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    drawRoundedRect(ctx, -6, 6, 28, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(19, 6.5, 4, 6);
  }

  // Backpack
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, -13, -7, 8, 14, 3);
  ctx.fill();
  ctx.stroke();

  // Body / Jacket
  ctx.fillStyle = outfitColor;
  drawRoundedRect(ctx, -7, -11 + bob * 0.2, 15, 22, 6);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(3, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Baseball Cap visor facing forward
  ctx.fillStyle = capColor;
  ctx.beginPath();
  ctx.arc(1, 0, 8.2, Math.PI * 0.45, Math.PI * 1.55);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(4, -5, 7, 10, 3);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawCar(
  ctx: CanvasRenderingContext2D,
  car: Car,
  night: number,
  isPlayerCar: boolean,
  playerTier: number,
) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  const len = car.kind === 'van' ? 58 : 50;
  const wid = car.kind === 'van' ? 30 : 26;

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  drawRoundedRect(ctx, -len / 2 + 4, -wid / 2 + 5, len, wid, 8);
  ctx.fill();

  // Wheels
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-len / 2 + 6, -wid / 2 - 3, 11, 4);
  ctx.fillRect(len / 2 - 17, -wid / 2 - 3, 11, 4);
  ctx.fillRect(-len / 2 + 6, wid / 2 - 1, 11, 4);
  ctx.fillRect(len / 2 - 17, wid / 2 - 1, 11, 4);

  // Chassis
  ctx.fillStyle = car.exploded ? '#334155' : car.color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -len / 2, -wid / 2, len, wid, 8);
  ctx.fill();
  ctx.stroke();

  // Racing stripe on upgraded player cars
  if (!car.exploded && car.isPlayerOwned && playerTier >= 1) {
    ctx.fillStyle = car.accentColor;
    ctx.fillRect(-len / 2 + 3, -3, len - 6, 6);
  }
  if (car.isPlayerOwned && playerTier === 2) {
    // Rear spoiler
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-len / 2 - 2, -wid / 2 + 1, 6, wid - 2);
  }

  // Windshield & cabin
  ctx.fillStyle = car.exploded ? '#1e293b' : '#bae6fd';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -len * 0.16, -wid / 2 + 4, len * 0.44, wid - 8, 5);
  ctx.fill();
  ctx.stroke();

  // Roof
  ctx.fillStyle = car.exploded ? '#1e293b' : car.color;
  drawRoundedRect(ctx, -len * 0.18, -wid / 2 + 6, len * 0.28, wid - 12, 4);
  ctx.fill();

  // Taxi sign
  if (car.kind === 'taxi' && !car.exploded) {
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, -5, -7, 10, 14, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Headlight bulbs
  if (!car.exploded) {
    ctx.fillStyle = night > 0.2 || isPlayerCar ? '#fef08a' : '#f8fafc';
    ctx.fillRect(len / 2 - 4, -wid / 2 + 4, 4, 5);
    ctx.fillRect(len / 2 - 4, wid / 2 - 9, 4, 5);
  }

  // Taillights
  ctx.fillStyle = car.exploded ? '#475569' : '#ef4444';
  ctx.fillRect(-len / 2, -wid / 2 + 4, 3, 5);
  ctx.fillRect(-len / 2, wid / 2 - 9, 3, 5);

  // Subtle cartoon scratch / damage badge if car hp < 60
  if (car.hp < 60) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(len / 2 - 14, -wid / 2 + 6);
    ctx.lineTo(len / 2 - 8, -2);
    ctx.lineTo(len / 2 - 12, 5);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCartoonBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);

  if (b.kind === 'rocket') {
    // Rocket exhaust flame
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-20, 0);
    ctx.lineTo(-8, 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -8, -4.5, 16, 9, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(7, -4.5);
    ctx.lineTo(14, 0);
    ctx.lineTo(7, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Bright cartoon tracer streak
  ctx.fillStyle = b.kind === 'uzi' ? 'rgba(192, 132, 252, 0.55)' : 'rgba(253, 224, 71, 0.55)';
  ctx.fillRect(-15, -2, 12, 4);

  // Cartoon pill bullet
  ctx.fillStyle = b.kind === 'uzi' ? '#e879f9' : '#facc15';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -4, -3, 10, 6, 3);
  ctx.fill();
  ctx.stroke();

  // Tip highlight
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(1, -1.2, 3, 2.4);
  ctx.restore();
}

function drawPoliceCar(ctx: CanvasRenderingContext2D, cop: PoliceCar, night: number, timeSec: number) {
  ctx.save();
  ctx.translate(cop.x, cop.y);
  ctx.rotate(cop.angle);

  const len = 52;
  const wid = 27;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  drawRoundedRect(ctx, -len / 2 + 4, -wid / 2 + 5, len, wid, 8);
  ctx.fill();

  // Black & White body (charred if exploded)
  ctx.fillStyle = cop.exploded ? '#334155' : '#1e293b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, -len / 2, -wid / 2, len, wid, 8);
  ctx.fill();
  ctx.stroke();

  // White doors/roof
  ctx.fillStyle = cop.exploded ? '#475569' : '#f8fafc';
  ctx.fillRect(-len * 0.18, -wid / 2 + 2, len * 0.38, wid - 4);

  // Windshield
  ctx.fillStyle = cop.exploded ? '#0f172a' : '#bae6fd';
  drawRoundedRect(ctx, 2, -wid / 2 + 4, 14, wid - 8, 4);
  ctx.fill();

  // Flashing Siren Bar
  if (!cop.exploded) {
    const flash = Math.floor(timeSec * 8 + cop.sirenPhase) % 2 === 0;
    ctx.fillStyle = flash ? '#ef4444' : '#991b1b';
    ctx.fillRect(-5, -wid / 2 + 4, 7, wid / 2 - 4);
    ctx.fillStyle = flash ? '#1d4ed8' : '#38bdf8';
    ctx.fillRect(-5, 0, 7, wid / 2 - 4);

    if (cop.alerted) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = flash ? 'rgba(239, 68, 68, 0.25)' : 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(-2, 0, night > 0.2 ? 48 : 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}
