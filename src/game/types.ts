export type GameMode = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'BUSTED' | 'WASTED' | 'GAME_OVER';

export type WeaponId = 'fists' | 'handgun' | 'uzi' | 'bazooka';

export interface WeaponSlotInfo {
  id: WeaponId;
  name: string;
  keyHint: string;
  unlocked: boolean;
  ammo: number; // -1 for unlimited (fists)
  maxAmmo: number;
}

export type JobType = 'pizza' | 'taxi' | 'package';

export type JobPhase = 'pickup' | 'dropoff';

export interface Vec2 {
  x: number;
  y: number;
}

export interface SaveData {
  money: number;
  bestScore: number;
  carTier: number; // 0: Hatchback, 1: Sport Coupe, 2: TurboGT
  apartmentTier: number; // 0: Studio, 1: Loft, 2: Penthouse
  jobsCompleted: number;
  dayCount: number;
  muted: boolean;
  outfitColor: string;
  capColor: string;
  carColor: string;
}

export const OUTFIT_COLORS = [
  { name: 'Royal Blue', color: '#3b82f6' },
  { name: 'Crimson Red', color: '#ef4444' },
  { name: 'Emerald', color: '#10b981' },
  { name: 'Sunset Gold', color: '#f59e0b' },
  { name: 'Violet', color: '#8b5cf6' },
  { name: 'Hot Pink', color: '#ec4899' },
  { name: 'Cyan', color: '#06b6d4' },
  { name: 'Charcoal', color: '#334155' },
] as const;

export const CAP_COLORS = [
  { name: 'Cherry Red', color: '#ef4444' },
  { name: 'Cobalt', color: '#2563eb' },
  { name: 'Gold', color: '#facc15' },
  { name: 'Mint', color: '#10b981' },
  { name: 'Purple', color: '#8b5cf6' },
  { name: 'Tangerine', color: '#f97316' },
  { name: 'Snow White', color: '#f8fafc' },
  { name: 'Jet Black', color: '#1e293b' },
] as const;

export const CAR_COLORS = [
  { name: 'Sunset Orange', color: '#fb923c' },
  { name: 'Sky Racer', color: '#0ea5e9' },
  { name: 'Turbo Red', color: '#ef4444' },
  { name: 'Taxi Yellow', color: '#facc15' },
  { name: 'Mint Teal', color: '#14b8a6' },
  { name: 'Electric Violet', color: '#8b5cf6' },
  { name: 'Bubblegum Pink', color: '#ec4899' },
  { name: 'Midnight Slate', color: '#334155' },
] as const;

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  walkCycle: number;
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  hunger: number;
  maxHunger: number;
  inCarId: string | null;
  invulnTimer: number;
  spinTimer: number;
  hiddenInShade: boolean;
}

export interface Car {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  steerAngle: number;
  color: string;
  accentColor: string;
  kind: 'sedan' | 'taxi' | 'van' | 'coupe' | 'player';
  isPlayerOwned?: boolean;
  hp: number;
  maxHp: number;
  exploded?: boolean;
  smokeTimer?: number;
  respawnTimer?: number;
  spinTimer: number;
  bounceTimer: number;
}

export interface PoliceCar {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  sirenPhase: number;
  alerted: boolean;
  hp: number;
  maxHp: number;
  exploded?: boolean;
  spinTimer: number;
  patrolTarget: Vec2;
  stuckAnchor: Vec2;
  stuckCheckTimer: number;
  stuckTotalTimer: number;
  reverseTimer: number;
  reverseSteerDir: number;
  fireCooldown: number;
}

export interface Bullet {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
  fromPolice: boolean;
  damage: number;
  kind: 'bullet' | 'uzi' | 'rocket';
  splashRadius?: number;
}

export interface Pedestrian {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  shirtColor: string;
  hairColor: string;
  skinColor: string;
  walkPhase: number;
  dodgeTimer: number;
  bounceTimer: number;
  target: Vec2;
  zone: 'sidewalk' | 'park' | 'beach';
  exclaimTimer: number;
  exclaimText?: string;
  hp: number;
  maxHp: number;
  state: 'calm' | 'flee' | 'fight' | 'dying' | 'dead';
  hostileTimer: number;
  punchCooldown: number;
  deathTimer: number;
  respawnTimer: number;
}

export interface TrafficCone {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spinVel: number;
  knocked: boolean;
  resetTimer: number;
}

export interface DestructibleProp {
  id: string;
  kind: 'bin' | 'fence';
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  resetTimer: number;
}

export interface WeaponPickup {
  id: string;
  weapon: Exclude<WeaponId, 'fists'>;
  ammo: number;
  x: number;
  y: number;
  source: 'gunshop' | 'rooftop' | 'alley' | 'crate';
  label: string;
  available: boolean;
  respawnTimer: number;
}

export interface WorldMark {
  x: number;
  y: number;
  radius: number;
  kind: 'bullet' | 'scorch';
  alpha: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface Building {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  roofColor: string;
  trimColor: string;
  kind: 'apartment' | 'pizzeria' | 'shop' | 'depot' | 'police' | 'office' | 'cafe' | 'beachhouse' | 'gunshop' | 'hospital';
  awningColor?: string;
}

export interface Tree {
  x: number;
  y: number;
  radius: number;
  kind: 'oak' | 'palm';
  swayOffset: number;
}

export interface BeachProp {
  x: number;
  y: number;
  kind: 'umbrella' | 'towel' | 'bench' | 'fountain' | 'hideout';
  color: string;
  angle: number;
}

export interface JobPad {
  type: JobType;
  label: string;
  x: number;
  y: number;
  color: string;
  rewardRange: [number, number];
}

export interface ActiveJob {
  type: JobType;
  title: string;
  phase: JobPhase;
  pickup: Vec2;
  dropoff: Vec2;
  pickupLabel: string;
  dropoffLabel: string;
  timeLeft: number;
  maxTime: number;
  reward: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'spark' | 'star' | 'leaf' | 'splash';
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export type RandomEventType = 'race' | 'wallet' | 'sale';

export interface NpcSpeechBubble {
  pedId: string;
  text: string;
  timer: number;
  loading?: boolean;
  isError?: boolean;
}

export interface RandomEvent {
  type: RandomEventType;
  title: string;
  subtitle: string;
  phase: 'ready' | 'active';
  timeLeft: number;
  maxTime: number;
  reward: number;
  target: Vec2;
  checkpoints?: Vec2[];
  checkpointIndex?: number;
  ownerPos?: Vec2;
  ownerLabel?: string;
  rival?: {
    x: number;
    y: number;
    angle: number;
    speed: number;
    checkpointIndex: number;
  };
}

export interface HudSnapshot {
  mode: GameMode;
  money: number;
  bestScore: number;
  health: number;
  maxHealth: number;
  energy: number;
  maxEnergy: number;
  hunger: number;
  maxHunger: number;
  wantedLevel: number; // 0..3
  wantedProgress: number; // 0..1 cooldown bar
  bustProgress: number; // 0..1 busted meter
  inCar: boolean;
  carHp: number;
  carDamaged: boolean;
  speedMph: number;
  carTier: number;
  apartmentTier: number;
  jobsCompleted: number;
  dayCount: number;
  timeOfDay: number; // 0..1
  timeLabel: string;
  activeJob: ActiveJob | null;
  randomEvent: RandomEvent | null;
  nearCarPrompt: boolean;
  nearShopPrompt: boolean;
  nearJobPrompt: JobPad | null;
  nearPedestrianPrompt: boolean;
  hiddenInShade: boolean;
  gameOverReason: string;
  lastBustFine: number;
  bustedMissionFailed: boolean;
  lastWastedPenalty: number;
  activeWeapon: WeaponId;
  weapons: WeaponSlotInfo[];
  outfitColor: string;
  capColor: string;
  carColor: string;
}
