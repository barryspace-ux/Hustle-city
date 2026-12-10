import type { ActiveJob, Car, Player, PoliceCar, RandomEvent, WeaponPickup } from './types.ts';
import {
  BEACH_SAND_X,
  BUILDINGS,
  HIDEOUT_ZONES,
  JOB_PADS,
  OCEAN_X,
  PARK_RECT,
  ROAD_H,
  ROAD_V,
  ROAD_WIDTH,
  SHOP_PAD,
  WORLD_H,
  WORLD_W,
} from './world.ts';

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  player: Player,
  cars: Car[],
  police: PoliceCar[],
  activeJob: ActiveJob | null,
  randomEvent: RandomEvent | null = null,
  weaponPickups: WeaponPickup[] = [],
) {
  const sx = w / WORLD_W;
  const sy = h / WORLD_H;

  ctx.clearRect(0, 0, w, h);

  // Ground
  ctx.fillStyle = '#4d7c0f';
  ctx.fillRect(0, 0, w, h);

  // Beach & Ocean
  ctx.fillStyle = '#fde047';
  ctx.fillRect(BEACH_SAND_X * sx, 0, (OCEAN_X - BEACH_SAND_X) * sx, h);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(OCEAN_X * sx, 0, (WORLD_W - OCEAN_X) * sx, h);

  // Park
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(PARK_RECT.x * sx, PARK_RECT.y * sy, PARK_RECT.w * sx, PARK_RECT.h * sy);

  // Roads
  ctx.fillStyle = '#334155';
  for (const ry of ROAD_H) {
    ctx.fillRect(0, (ry - ROAD_WIDTH / 2) * sy, BEACH_SAND_X * sx, ROAD_WIDTH * sy);
  }
  for (const rx of ROAD_V) {
    ctx.fillRect((rx - ROAD_WIDTH / 2) * sx, 0, ROAD_WIDTH * sx, h);
  }

  // Buildings
  for (const b of BUILDINGS) {
    ctx.fillStyle = b.roofColor;
    ctx.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
    if (b.kind === 'hospital') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect((b.x + b.w * 0.42) * sx, (b.y + b.h * 0.25) * sy, b.w * 0.16 * sx, b.h * 0.5 * sy);
      ctx.fillRect((b.x + b.w * 0.25) * sx, (b.y + b.h * 0.42) * sy, b.w * 0.5 * sx, b.h * 0.16 * sy);
    }
  }

  // Hideouts
  ctx.fillStyle = '#38bdf8';
  for (const hz of HIDEOUT_ZONES) {
    ctx.beginPath();
    ctx.arc(hz.x * sx, hz.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Weapon Pickups & Crates
  for (const wp of weaponPickups) {
    if (!wp.available) continue;
    ctx.fillStyle = wp.source === 'crate' ? '#f59e0b' : '#c084fc';
    ctx.fillRect(wp.x * sx - 2, wp.y * sy - 2, 4, 4);
  }

  // Shop Pad
  ctx.fillStyle = randomEvent?.type === 'sale' ? '#fde047' : '#10b981';
  ctx.fillRect(SHOP_PAD.x * sx - 3, SHOP_PAD.y * sy - 3, 6, 6);

  // Job Pads (when idle)
  if (!activeJob) {
    for (const pad of JOB_PADS) {
      ctx.fillStyle = pad.color;
      ctx.beginPath();
      ctx.arc(pad.x * sx, pad.y * sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Parked cars
  ctx.fillStyle = '#cbd5e1';
  for (const c of cars) {
    if (c.exploded) continue;
    ctx.fillRect(c.x * sx - 1.5, c.y * sy - 1.5, 3, 3);
  }

  // Police cars
  ctx.fillStyle = '#ef4444';
  for (const cop of police) {
    if (cop.exploded) continue;
    ctx.beginPath();
    ctx.arc(cop.x * sx, cop.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Random Event Marker
  if (randomEvent && randomEvent.type !== 'sale') {
    ctx.fillStyle = randomEvent.type === 'race' ? '#06b6d4' : '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(randomEvent.target.x * sx, randomEvent.target.y * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Active Job Target
  if (activeJob) {
    const target = activeJob.phase === 'pickup' ? activeJob.pickup : activeJob.dropoff;
    ctx.fillStyle = activeJob.phase === 'pickup' ? '#facc15' : '#22c55e';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(target.x * sx, target.y * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Player dot
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x * sx, player.y * sy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
