import type {
  BeachProp,
  Building,
  Car,
  DestructibleProp,
  JobPad,
  TrafficCone,
  Tree,
  Vec2,
  WeaponId,
  WeaponPickup,
} from './types.ts';

export const WORLD_W = 2400;
export const WORLD_H = 1800;

export const ROAD_H = [220, 760, 1280] as const;
export const ROAD_V = [240, 860, 1480] as const;
export const ROAD_WIDTH = 132;
export const SIDEWALK_PAD = 24;

export const BEACH_SAND_X = 1850;
export const OCEAN_X = 2140;

export const PARK_RECT = { x: 965, y: 335, w: 410, h: 315 };

export const SHOP_PAD: Vec2 = { x: 1070, y: 1055 };

export const HIDEOUT_ZONES: Array<{ x: number; y: number; r: number; label: string }> = [
  { x: 1170, y: 492, r: 74, label: 'Park Gazebo Hideout' },
  { x: 585, y: 555, r: 68, label: 'Back-Alley Garage' },
];

export const POLICE_STATIONS: Array<{ name: string; x: number; y: number }> = [
  { name: 'City Police Station', x: 685, y: 1055 },
];

export const HOSPITAL_SPAWNS: Array<{ name: string; x: number; y: number }> = [
  { name: 'Hustle General Hospital', x: 660, y: 1352 },
];

export const ROOFTOP_DECK = { x: 1235, y: 1420, w: 110, h: 110 };

export const BUILDINGS: Building[] = [
  {
    id: 'home',
    name: 'Home Apartments',
    x: 345,
    y: 330,
    w: 215,
    h: 160,
    roofColor: '#f59e0b',
    trimColor: '#fef3c7',
    kind: 'apartment',
    awningColor: '#d97706',
  },
  {
    id: 'cafe',
    name: 'Sunset Cafe',
    x: 615,
    y: 330,
    w: 155,
    h: 150,
    roofColor: '#ec4899',
    trimColor: '#fce7f3',
    kind: 'cafe',
    awningColor: '#db2777',
  },
  {
    id: 'taxi_hq',
    name: 'Metro Taxi Hub',
    x: 1585,
    y: 330,
    w: 190,
    h: 155,
    roofColor: '#eab308',
    trimColor: '#fef9c3',
    kind: 'office',
    awningColor: '#ca8a04',
  },
  {
    id: 'pizzeria',
    name: "Tony's Pizzeria",
    x: 345,
    y: 870,
    w: 200,
    h: 150,
    roofColor: '#ef4444',
    trimColor: '#fee2e2',
    kind: 'pizzeria',
    awningColor: '#dc2626',
  },
  {
    id: 'police',
    name: 'City Police',
    x: 605,
    y: 870,
    w: 165,
    h: 150,
    roofColor: '#2563eb',
    trimColor: '#dbeafe',
    kind: 'police',
    awningColor: '#1d4ed8',
  },
  {
    id: 'shop',
    name: 'Hustle Mart & Motors',
    x: 965,
    y: 870,
    w: 225,
    h: 150,
    roofColor: '#0d9488',
    trimColor: '#ccfbf1',
    kind: 'shop',
    awningColor: '#0f766e',
  },
  {
    id: 'depot',
    name: 'Cargo Depot',
    x: 1585,
    y: 870,
    w: 195,
    h: 155,
    roofColor: '#6366f1',
    trimColor: '#e0e7ff',
    kind: 'depot',
    awningColor: '#4f46e5',
  },
  {
    id: 'tower',
    name: 'Downtown Suites',
    x: 345,
    y: 1390,
    w: 215,
    h: 165,
    roofColor: '#0284c7',
    trimColor: '#e0f2fe',
    kind: 'office',
    awningColor: '#0369a1',
  },
  {
    id: 'bistro',
    name: 'Parkside Bistro',
    x: 965,
    y: 1390,
    w: 225,
    h: 155,
    roofColor: '#f97316',
    trimColor: '#ffedd5',
    kind: 'cafe',
    awningColor: '#ea580c',
  },
  {
    id: 'surfshack',
    name: 'Boardwalk Surf Shack',
    x: 1585,
    y: 1390,
    w: 190,
    h: 155,
    roofColor: '#14b8a6',
    trimColor: '#ccfbf1',
    kind: 'beachhouse',
    awningColor: '#0d9488',
  },
  {
    id: 'gunshop',
    name: 'Bolt Gun Shop',
    x: 1225,
    y: 870,
    w: 155,
    h: 145,
    roofColor: '#475569',
    trimColor: '#e2e8f0',
    kind: 'gunshop',
    awningColor: '#b91c1c',
  },
  {
    id: 'hospital',
    name: 'Hustle General',
    x: 585,
    y: 1390,
    w: 150,
    h: 145,
    roofColor: '#f8fafc',
    trimColor: '#e2e8f0',
    kind: 'hospital',
    awningColor: '#dc2626',
  },
];

export const JOB_PADS: JobPad[] = [
  {
    type: 'pizza',
    label: 'Pizza Delivery',
    x: 445,
    y: 1065,
    color: '#ef4444',
    rewardRange: [60, 90],
  },
  {
    type: 'taxi',
    label: 'Taxi Fare',
    x: 1680,
    y: 525,
    color: '#eab308',
    rewardRange: [70, 105],
  },
  {
    type: 'package',
    label: 'Package Express',
    x: 1680,
    y: 1065,
    color: '#6366f1',
    rewardRange: [65, 95],
  },
];

export const DELIVERY_SPOTS: Array<{ label: string; x: number; y: number }> = [
  { label: 'Home Apartments', x: 450, y: 530 },
  { label: 'Sunset Cafe', x: 690, y: 525 },
  { label: 'Downtown Suites', x: 450, y: 1350 },
  { label: 'Parkside Bistro', x: 1075, y: 1350 },
  { label: 'Boardwalk Surf Shack', x: 1680, y: 1350 },
  { label: 'Sunny Beach Pier', x: 1960, y: 760 },
  { label: 'Central Park Gate', x: 1170, y: 690 },
  { label: 'Hustle Mart', x: 1070, y: 1060 },
];

export const TREES: Tree[] = [
  // Park oaks
  { x: 1015, y: 385, radius: 34, kind: 'oak', swayOffset: 0.2 },
  { x: 1325, y: 385, radius: 36, kind: 'oak', swayOffset: 1.4 },
  { x: 1015, y: 600, radius: 32, kind: 'oak', swayOffset: 2.1 },
  { x: 1325, y: 600, radius: 34, kind: 'oak', swayOffset: 3.3 },
  { x: 1170, y: 375, radius: 28, kind: 'oak', swayOffset: 0.9 },
  // Street & median trees
  { x: 140, y: 460, radius: 28, kind: 'oak', swayOffset: 1.8 },
  { x: 140, y: 1000, radius: 30, kind: 'oak', swayOffset: 2.7 },
  { x: 765, y: 1505, radius: 30, kind: 'oak', swayOffset: 0.5 },
  { x: 1365, y: 1605, radius: 32, kind: 'oak', swayOffset: 2.2 },
  // Beach palms
  { x: 1890, y: 340, radius: 30, kind: 'palm', swayOffset: 0.4 },
  { x: 1895, y: 610, radius: 32, kind: 'palm', swayOffset: 1.9 },
  { x: 1895, y: 920, radius: 31, kind: 'palm', swayOffset: 3.1 },
  { x: 1895, y: 1180, radius: 30, kind: 'palm', swayOffset: 0.8 },
  { x: 1895, y: 1490, radius: 33, kind: 'palm', swayOffset: 2.5 },
];

export const BEACH_PROPS: BeachProp[] = [
  { x: 1170, y: 492, kind: 'fountain', color: '#38bdf8', angle: 0 },
  { x: 1095, y: 492, kind: 'bench', color: '#92400e', angle: Math.PI / 2 },
  { x: 1245, y: 492, kind: 'bench', color: '#92400e', angle: -Math.PI / 2 },
  { x: 585, y: 555, kind: 'hideout', color: '#334155', angle: 0 },
  { x: 2015, y: 400, kind: 'umbrella', color: '#f43f5e', angle: 0.3 },
  { x: 2030, y: 540, kind: 'umbrella', color: '#f59e0b', angle: 1.1 },
  { x: 2010, y: 890, kind: 'umbrella', color: '#06b6d4', angle: 2.2 },
  { x: 2035, y: 1100, kind: 'umbrella', color: '#8b5cf6', angle: 0.7 },
  { x: 2020, y: 1420, kind: 'umbrella', color: '#10b981', angle: 1.6 },
  { x: 1975, y: 430, kind: 'towel', color: '#fb7185', angle: 0 },
  { x: 1980, y: 920, kind: 'towel', color: '#38bdf8', angle: 0.1 },
  { x: 1985, y: 1450, kind: 'towel', color: '#facc15', angle: -0.08 },
];

export const STREETLAMPS: Vec2[] = [
  { x: 158, y: 140 },
  { x: 325, y: 140 },
  { x: 775, y: 140 },
  { x: 945, y: 140 },
  { x: 1395, y: 140 },
  { x: 1565, y: 140 },
  { x: 325, y: 675 },
  { x: 775, y: 675 },
  { x: 945, y: 675 },
  { x: 1395, y: 675 },
  { x: 1565, y: 675 },
  { x: 325, y: 1195 },
  { x: 775, y: 1195 },
  { x: 945, y: 1195 },
  { x: 1395, y: 1195 },
  { x: 1565, y: 1195 },
];

export function createInitialCars(carTier: number): Car[] {
  const playerSpecs = getPlayerCarVisuals(carTier);
  return [
    {
      id: 'car_player',
      x: 410,
      y: 265,
      vx: 0,
      vy: 0,
      angle: 0,
      speed: 0,
      steerAngle: 0,
      color: playerSpecs.color,
      accentColor: playerSpecs.accent,
      kind: 'player',
      isPlayerOwned: true,
      hp: 100,
      maxHp: 100,
      spinTimer: 0,
      bounceTimer: 0,
    },
    {
      id: 'car_taxi',
      x: 1535,
      y: 390,
      vx: 0,
      vy: 0,
      angle: Math.PI / 2,
      speed: 0,
      steerAngle: 0,
      color: '#facc15',
      accentColor: '#1e293b',
      kind: 'taxi',
      hp: 100,
      maxHp: 100,
      spinTimer: 0,
      bounceTimer: 0,
    },
    {
      id: 'car_van',
      x: 1535,
      y: 940,
      vx: 0,
      vy: 0,
      angle: Math.PI / 2,
      speed: 0,
      steerAngle: 0,
      color: '#6366f1',
      accentColor: '#e0e7ff',
      kind: 'van',
      hp: 100,
      maxHp: 100,
      spinTimer: 0,
      bounceTimer: 0,
    },
    {
      id: 'car_beach',
      x: 1790,
      y: 1235,
      vx: 0,
      vy: 0,
      angle: 0,
      speed: 0,
      steerAngle: 0,
      color: '#14b8a6',
      accentColor: '#fef08a',
      kind: 'coupe',
      hp: 100,
      maxHp: 100,
      spinTimer: 0,
      bounceTimer: 0,
    },
    {
      id: 'car_park',
      x: 915,
      y: 520,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      speed: 0,
      steerAngle: 0,
      color: '#fb7185',
      accentColor: '#ffffff',
      kind: 'sedan',
      hp: 100,
      maxHp: 100,
      spinTimer: 0,
      bounceTimer: 0,
    },
  ];
}

export function getPlayerCarVisuals(carTier: number): { color: string; accent: string; name: string } {
  if (carTier === 2) {
    return { color: '#ef4444', accent: '#fde047', name: 'Apex Turbo GT' };
  }
  if (carTier === 1) {
    return { color: '#0ea5e9', accent: '#ffffff', name: 'Bolt Sport Coupe' };
  }
  return { color: '#fb923c', accent: '#fff7ed', name: 'City Hatchback' };
}

export function createInitialCones(): TrafficCone[] {
  const spots: Array<[number, number]> = [
    [300, 175],
    [300, 265],
    [805, 705],
    [915, 705],
    [915, 815],
    [1425, 705],
    [1535, 705],
    [805, 1225],
    [915, 1225],
    [1425, 1225],
    [1765, 705],
    [1765, 815],
    [540, 815],
    [1250, 270],
  ];
  return spots.map(([x, y], idx) => ({
    id: `cone_${idx}`,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: 0,
    spinVel: 0,
    knocked: false,
    resetTimer: 0,
  }));
}

export function createInitialDestructibleProps(): DestructibleProp[] {
  const bins: Array<[number, number]> = [
    [332, 505],
    [590, 495],
    [955, 680],
    [1198, 1020],
    [1575, 510],
    [1575, 1030],
    [955, 1360],
    [1830, 705],
    [332, 1365],
    [1170, 655],
  ];
  const fences: Array<[number, number, number]> = [
    [965, 326, 0],
    [1030, 326, 0],
    [1310, 326, 0],
    [1370, 326, 0],
    [965, 658, 0],
    [1030, 658, 0],
    [1310, 658, 0],
    [485, 555, Math.PI / 2],
    [485, 615, Math.PI / 2],
    [1575, 1560, 0],
    [1640, 1560, 0],
  ];

  const list: DestructibleProp[] = bins.map(([x, y], idx) => ({
    id: `bin_${idx}`,
    kind: 'bin',
    x,
    y,
    angle: 0,
    hp: 30,
    maxHp: 30,
    broken: false,
    resetTimer: 0,
  }));

  fences.forEach(([x, y, angle], idx) => {
    list.push({
      id: `fence_${idx}`,
      kind: 'fence',
      x,
      y,
      angle,
      hp: 35,
      maxHp: 35,
      broken: false,
      resetTimer: 0,
    });
  });

  return list;
}

export function pickRandomCrateWeapon(): { weapon: Exclude<WeaponId, 'fists'>; ammo: number; label: string } {
  const roll = Math.random();
  if (roll < 0.42) return { weapon: 'handgun', ammo: 24, label: 'Handgun Crate' };
  if (roll < 0.78) return { weapon: 'uzi', ammo: 60, label: 'Uzi Crate' };
  return { weapon: 'bazooka', ammo: 4, label: 'Bazooka Crate' };
}

export function createInitialWeaponPickups(): WeaponPickup[] {
  const crateSpots: Vec2[] = [
    { x: 1320, y: 500 },
    { x: 1960, y: 635 },
    { x: 145, y: 620 },
    { x: 1690, y: 1620 },
  ];

  const pickups: WeaponPickup[] = [
    {
      id: 'wp_gunshop_handgun',
      weapon: 'handgun',
      ammo: 24,
      x: 1302,
      y: 1055,
      source: 'gunshop',
      label: 'Handgun',
      available: true,
      respawnTimer: 0,
    },
    {
      id: 'wp_alley_uzi',
      weapon: 'uzi',
      ammo: 60,
      x: 515,
      y: 605,
      source: 'alley',
      label: 'Uzi',
      available: true,
      respawnTimer: 0,
    },
    {
      id: 'wp_rooftop_bazooka',
      weapon: 'bazooka',
      ammo: 4,
      x: ROOFTOP_DECK.x + ROOFTOP_DECK.w / 2,
      y: ROOFTOP_DECK.y + ROOFTOP_DECK.h / 2,
      source: 'rooftop',
      label: 'Bazooka',
      available: true,
      respawnTimer: 0,
    },
  ];

  crateSpots.forEach((spot, idx) => {
    const roll = pickRandomCrateWeapon();
    pickups.push({
      id: `wp_crate_${idx}`,
      weapon: roll.weapon,
      ammo: roll.ammo,
      x: spot.x,
      y: spot.y,
      source: 'crate',
      label: roll.label,
      available: true,
      respawnTimer: 0,
    });
  });

  return pickups;
}

export function isOnRoad(x: number, y: number): boolean {
  for (const ry of ROAD_H) {
    if (Math.abs(y - ry) <= ROAD_WIDTH / 2) return true;
  }
  for (const rx of ROAD_V) {
    if (Math.abs(x - rx) <= ROAD_WIDTH / 2) return true;
  }
  return false;
}

export function getTimeLabel(timeOfDay: number): string {
  const hour = Math.floor(timeOfDay * 24);
  if (hour >= 6 && hour < 11) return 'Morning';
  if (hour >= 11 && hour < 16) return 'Afternoon';
  if (hour >= 16 && hour < 20) return 'Sunset';
  return 'Night';
}
