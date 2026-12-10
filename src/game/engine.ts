import { soundEngine } from './audio.ts';
import { renderWorld } from './renderer.ts';
import { loadSaveData, persistSaveData, resetSaveData } from './storage.ts';
import type {
  ActiveJob,
  Bullet,
  Car,
  DestructibleProp,
  FloatingText,
  GameMode,
  HudSnapshot,
  JobPad,
  JobType,
  NpcSpeechBubble,
  Particle,
  Pedestrian,
  Player,
  PoliceCar,
  RandomEvent,
  RandomEventType,
  SaveData,
  ShockwaveRing,
  SkidMark,
  TrafficCone,
  Vec2,
  WeaponId,
  WeaponPickup,
  WeaponSlotInfo,
  WorldMark,
} from './types.ts';
import {
  BEACH_PROPS,
  BEACH_SAND_X,
  BUILDINGS,
  createInitialCars,
  createInitialCones,
  createInitialDestructibleProps,
  createInitialWeaponPickups,
  DELIVERY_SPOTS,
  getPlayerCarVisuals,
  getTimeLabel,
  HIDEOUT_ZONES,
  HOSPITAL_SPAWNS,
  isOnRoad,
  JOB_PADS,
  OCEAN_X,
  PARK_RECT,
  pickRandomCrateWeapon,
  POLICE_STATIONS,
  ROAD_H,
  ROAD_V,
  SHOP_PAD,
  TREES,
  WORLD_H,
  WORLD_W,
} from './world.ts';

const WANTED_DECAY_SECONDS = 20;
const BUSTED_DURATION_SECONDS = 2.0;
const BUST_TRIGGER_DISTANCE = 40;
const BUST_RESET_DISTANCE = 80;

const WEAPON_MAX_AMMO: Record<WeaponId, number> = {
  fists: -1,
  handgun: 60,
  uzi: 180,
  bazooka: 12,
};

const WEAPON_LABELS: Record<WeaponId, string> = {
  fists: 'Fists',
  handgun: 'Handgun',
  uzi: 'Uzi',
  bazooka: 'Bazooka',
};

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  joyX: number;
  joyY: number;
}

export class HustleEngine {
  public mode: GameMode = 'TITLE_MENU';
  public save: SaveData;
  public player: Player;
  public cars: Car[];
  public police: PoliceCar[] = [];
  public bullets: Bullet[] = [];
  public pedestrians: Pedestrian[] = [];
  public cones: TrafficCone[];
  public destructibles: DestructibleProp[];
  public weaponPickups: WeaponPickup[];
  public worldMarks: WorldMark[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public skids: SkidMark[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public activeJob: ActiveJob | null = null;
  public randomEvent: RandomEvent | null = null;

  public activeWeapon: WeaponId = 'fists';
  public weaponUnlocked: Record<WeaponId, boolean> = {
    fists: true,
    handgun: false,
    uzi: false,
    bazooka: false,
  };
  public weaponAmmo: Record<WeaponId, number> = {
    fists: -1,
    handgun: 0,
    uzi: 0,
    bazooka: 0,
  };
  public punchCooldown = 0;
  public punchFlashTimer = 0;
  public fireCooldown = 0;
  public isFiring = false;
  public aimWorld: Vec2 | null = null;
  public playerDyingTimer = 0;
  public wastedReason = '';
  public lastWastedPenalty = 0;

  public cameraX = 640;
  public cameraY = 520;
  public shakeMag = 0;
  public shakeX = 0;
  public shakeY = 0;
  public hitstopTimer = 0;

  public timeSec = 0;
  public timeOfDay = 0.34; // Start around sunny morning (8:10 AM)
  public wantedLevel = 0;
  public wantedHeat = 0; // 0..100+
  public wantedCooldown = 0; // 0..20s
  public bustTimer = 0;
  public speedOffenseTimer = 0;
  public gameOverReason = '';
  public lastBustFine = 0;
  public bustedMissionFailed = false;
  public npcBubble: NpcSpeechBubble | null = null;
  private isPlayerAccelerating = false;
  private nextEventTimer = 14;
  private lastEventType: RandomEventType | null = null;

  public input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    joyX: 0,
    joyY: 0,
  };

  private onSaveHook?: (save: SaveData) => void;
  private onOpenShopHook?: () => void;

  constructor(onSave?: (save: SaveData) => void, onOpenShop?: () => void) {
    this.onSaveHook = onSave;
    this.onOpenShopHook = onOpenShop;
    this.save = loadSaveData();
    soundEngine.setMuted(this.save.muted);
    this.player = this.createInitialPlayer();
    this.cars = createInitialCars(this.save.carTier);
    this.syncPlayerCarSpecs();
    this.cones = createInitialCones();
    this.destructibles = createInitialDestructibleProps();
    this.weaponPickups = createInitialWeaponPickups();
    this.pedestrians = this.createInitialPedestrians();
    this.spawnPoliceCar(false);
  }

  private createInitialPlayer(): Player {
    const maxEnergy = 100 + this.save.apartmentTier * 25;
    return {
      x: 450,
      y: 265,
      vx: 0,
      vy: 0,
      angle: 0,
      walkCycle: 0,
      health: 100,
      maxHealth: 100,
      energy: maxEnergy,
      maxEnergy,
      hunger: 100,
      maxHunger: 100,
      inCarId: null,
      invulnTimer: 0,
      spinTimer: 0,
      hiddenInShade: false,
    };
  }

  private createInitialPedestrians(): Pedestrian[] {
    const shirts = ['#ec4899', '#8b5cf6', '#06b6d4', '#f97316', '#22c55e', '#eab308', '#3b82f6'];
    const hairs = ['#1e293b', '#78350f', '#facc15', '#b45309', '#475569'];
    const skins = ['#fde68a', '#fcd34d', '#d97706', '#fed7aa'];
    const peds: Pedestrian[] = [];

    for (let i = 0; i < 24; i++) {
      let zone: Pedestrian['zone'] = 'sidewalk';
      let x = 300;
      let y = 300;
      if (i >= 18) {
        zone = 'beach';
        x = BEACH_SAND_X + 45 + ((i * 53) % 190);
        y = 260 + ((i * 197) % 1250);
      } else if (i >= 13) {
        zone = 'park';
        x = PARK_RECT.x + 50 + ((i * 71) % (PARK_RECT.w - 100));
        y = PARK_RECT.y + 50 + ((i * 47) % (PARK_RECT.h - 100));
      } else {
        const horiz = i % 2 === 0;
        if (horiz) {
          const ry = ROAD_H[i % ROAD_H.length];
          x = 180 + ((i * 137) % 1560);
          y = ry + (i % 4 === 0 ? -78 : 78);
        } else {
          const rx = ROAD_V[i % ROAD_V.length];
          x = rx + (i % 4 === 1 ? -78 : 78);
          y = 180 + ((i * 173) % 1300);
        }
      }

      peds.push({
        id: `ped_${i}`,
        x,
        y,
        vx: 0,
        vy: 0,
        angle: (i * 1.1) % (Math.PI * 2),
        shirtColor: shirts[i % shirts.length],
        hairColor: hairs[i % hairs.length],
        skinColor: skins[i % skins.length],
        walkPhase: i * 0.7,
        dodgeTimer: 0,
        bounceTimer: 0,
        target: { x, y },
        zone,
        exclaimTimer: 0,
        hp: 50,
        maxHp: 50,
        state: 'calm',
        hostileTimer: 0,
        punchCooldown: 0,
        deathTimer: 0,
        respawnTimer: 0,
      });
    }
    return peds;
  }

  public applyCloudSave(cloud: Partial<SaveData>) {
    this.save = {
      ...this.save,
      money: Math.max(this.save.money, cloud.money ?? this.save.money),
      bestScore: Math.max(this.save.bestScore, cloud.bestScore ?? this.save.bestScore),
      carTier: Math.max(this.save.carTier, cloud.carTier ?? this.save.carTier),
      apartmentTier: Math.max(this.save.apartmentTier, cloud.apartmentTier ?? this.save.apartmentTier),
      jobsCompleted: Math.max(this.save.jobsCompleted, cloud.jobsCompleted ?? this.save.jobsCompleted),
      dayCount: Math.max(this.save.dayCount, cloud.dayCount ?? this.save.dayCount),
    };
    this.syncPlayerCarSpecs();
    this.player.maxEnergy = 100 + this.save.apartmentTier * 25;
    this.player.energy = Math.min(this.player.maxEnergy, Math.max(this.player.energy, 80));
    persistSaveData(this.save);
  }

  private syncPlayerCarSpecs() {
    const visuals = getPlayerCarVisuals(this.save.carTier);
    const owned = this.cars.find((c) => c.isPlayerOwned);
    if (owned) {
      owned.color = this.save.carColor;
      owned.accentColor = visuals.accent;
    }
  }

  public startNewOrResume() {
    soundEngine.unlock();
    soundEngine.playClick();
    if (this.mode === 'GAME_OVER') {
      this.restartRun(false);
    } else if (this.mode === 'BUSTED') {
      this.continueFromBusted();
    } else if (this.mode === 'WASTED') {
      this.continueFromWasted();
    } else {
      this.mode = 'PLAYING';
      this.cameraX = this.player.x;
      this.cameraY = this.player.y;
    }
  }

  public continueFromBusted() {
    soundEngine.unlock();
    soundEngine.playClick();
    this.bustTimer = 0;
    this.bustedMissionFailed = false;
    this.mode = 'PLAYING';
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
    this.clearInput();
  }

  public continueFromWasted() {
    try {
      soundEngine.unlock();
      soundEngine.playClick();
      const hospital = HOSPITAL_SPAWNS[0];
      this.player.inCarId = null;
      this.player.x = hospital.x;
      this.player.y = hospital.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.health = this.player.maxHealth;
      this.player.energy = this.player.maxEnergy;
      this.player.hunger = Math.max(65, this.player.hunger);
      this.player.invulnTimer = 2.0;
      this.playerDyingTimer = 0;

      for (const car of this.cars) {
        if (car.isPlayerOwned) {
          car.hp = car.maxHp;
          car.exploded = false;
          car.respawnTimer = 0;
        }
      }

      this.wantedLevel = 0;
      this.wantedHeat = 0;
      this.wantedCooldown = 0;
      this.bustTimer = 0;
      this.bullets = [];
      this.mode = 'PLAYING';
      this.cameraX = this.player.x;
      this.cameraY = this.player.y;
      this.clearInput();
      this.addFloatingText(this.player.x, this.player.y - 30, 'Discharged from Hospital', '#4ade80');
    } catch (err) {
      console.error('Hospital respawn error:', err);
      this.mode = 'PLAYING';
    }
  }

  public togglePause() {
    if (this.mode === 'PLAYING') {
      this.mode = 'PAUSED';
      soundEngine.stopAllContinuous();
      this.clearInput();
    } else if (this.mode === 'PAUSED') {
      soundEngine.unlock();
      this.mode = 'PLAYING';
    }
  }

  public restartRun(hardResetProgress = false) {
    soundEngine.unlock();
    soundEngine.stopAllContinuous();
    if (hardResetProgress) {
      this.save = resetSaveData(true);
    }
    this.player = this.createInitialPlayer();
    this.cars = createInitialCars(this.save.carTier);
    this.syncPlayerCarSpecs();
    this.cones = createInitialCones();
    this.destructibles = createInitialDestructibleProps();
    this.weaponPickups = createInitialWeaponPickups();
    this.pedestrians = this.createInitialPedestrians();
    this.police = [];
    this.bullets = [];
    this.worldMarks = [];
    this.shockwaves = [];
    this.spawnPoliceCar(false);
    this.skids = [];
    this.particles = [];
    this.floatingTexts = [];
    this.activeJob = null;
    this.randomEvent = null;
    this.nextEventTimer = 14;
    this.wantedLevel = 0;
    this.wantedHeat = 0;
    this.wantedCooldown = 0;
    this.bustTimer = 0;
    this.speedOffenseTimer = 0;
    this.lastBustFine = 0;
    this.bustedMissionFailed = false;
    this.lastWastedPenalty = 0;
    this.wastedReason = '';
    this.playerDyingTimer = 0;
    this.activeWeapon = 'fists';
    this.weaponUnlocked = { fists: true, handgun: false, uzi: false, bazooka: false };
    this.weaponAmmo = { fists: -1, handgun: 0, uzi: 0, bazooka: 0 };
    this.punchCooldown = 0;
    this.punchFlashTimer = 0;
    this.fireCooldown = 0;
    this.isPlayerAccelerating = false;
    this.timeOfDay = 0.34;
    this.gameOverReason = '';
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
    this.mode = 'PLAYING';
    this.clearInput();
  }

  public clearInput() {
    this.input.up = false;
    this.input.down = false;
    this.input.left = false;
    this.input.right = false;
    this.input.joyX = 0;
    this.input.joyY = 0;
    this.isFiring = false;
  }

  public setMuted(muted: boolean) {
    this.save.muted = muted;
    soundEngine.setMuted(muted);
    this.commitSave();
  }

  public setOutfitColor(outfitColor: string) {
    soundEngine.unlock();
    soundEngine.playClick();
    this.save.outfitColor = outfitColor;
    this.commitSave();
  }

  public setCapColor(capColor: string) {
    soundEngine.unlock();
    soundEngine.playClick();
    this.save.capColor = capColor;
    this.commitSave();
  }

  public setCarColor(carColor: string) {
    soundEngine.unlock();
    soundEngine.playClick();
    this.save.carColor = carColor;
    this.syncPlayerCarSpecs();
    this.commitSave();
  }

  private commitSave() {
    const score = this.computeCurrentScore();
    if (score > this.save.bestScore) {
      this.save.bestScore = score;
    }
    persistSaveData(this.save);
    this.onSaveHook?.({ ...this.save });
  }

  public computeCurrentScore(): number {
    return (
      this.save.money +
      this.save.carTier * 250 +
      this.save.apartmentTier * 350 +
      this.save.jobsCompleted * 45
    );
  }

  public selectWeapon(id: WeaponId): boolean {
    if (!this.weaponUnlocked[id]) {
      this.addFloatingText(this.player.x, this.player.y - 26, `${WEAPON_LABELS[id]} not found yet!`, '#94a3b8');
      return false;
    }
    if (this.activeWeapon !== id) {
      this.activeWeapon = id;
      soundEngine.unlock();
      soundEngine.playWeaponSwitch();
      this.addFloatingText(this.player.x, this.player.y - 26, WEAPON_LABELS[id], '#facc15');
    }
    return true;
  }

  public getWeaponSlots(): WeaponSlotInfo[] {
    return [
      { id: 'fists', name: 'Fists', keyHint: '1', unlocked: true, ammo: -1, maxAmmo: -1 },
      {
        id: 'handgun',
        name: 'Handgun',
        keyHint: '2',
        unlocked: this.weaponUnlocked.handgun,
        ammo: this.weaponAmmo.handgun,
        maxAmmo: WEAPON_MAX_AMMO.handgun,
      },
      {
        id: 'uzi',
        name: 'Uzi',
        keyHint: '3',
        unlocked: this.weaponUnlocked.uzi,
        ammo: this.weaponAmmo.uzi,
        maxAmmo: WEAPON_MAX_AMMO.uzi,
      },
      {
        id: 'bazooka',
        name: 'Bazooka',
        keyHint: '4',
        unlocked: this.weaponUnlocked.bazooka,
        ammo: this.weaponAmmo.bazooka,
        maxAmmo: WEAPON_MAX_AMMO.bazooka,
      },
    ];
  }

  public screenToWorld(screenX: number, screenY: number, viewW: number, viewH: number): Vec2 {
    return {
      x: screenX - viewW / 2 + this.cameraX,
      y: screenY - viewH / 2 + this.cameraY,
    };
  }

  public setAimWorld(wx: number, wy: number) {
    this.aimWorld = { x: wx, y: wy };
  }

  public triggerInteract() {
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return;
    soundEngine.unlock();

    // 1. If in car, exit car
    if (this.player.inCarId) {
      const car = this.cars.find((c) => c.id === this.player.inCarId);
      if (car) {
        const exitSide = car.angle - Math.PI / 2;
        let ex = car.x + Math.cos(exitSide) * 34;
        let ey = car.y + Math.sin(exitSide) * 34;
        if (this.collidesStatic(ex, ey, 12)) {
          ex = car.x - Math.cos(exitSide) * 34;
          ey = car.y - Math.sin(exitSide) * 34;
        }
        this.player.x = Math.min(OCEAN_X - 18, Math.max(24, ex));
        this.player.y = Math.min(WORLD_H - 24, Math.max(24, ey));
        this.player.inCarId = null;
        soundEngine.playDoor(false);
        soundEngine.updateEngine(false, 0);
      }
      return;
    }

    // 2. Check near Shop pad
    if (Math.hypot(this.player.x - SHOP_PAD.x, this.player.y - SHOP_PAD.y) < 62) {
      soundEngine.playClick();
      this.onOpenShopHook?.();
      return;
    }

    // 3. Check near Job Pad if idle
    if (!this.activeJob) {
      const nearPad = this.getNearJobPad();
      if (nearPad) {
        this.startJob(nearPad.type);
        return;
      }
    }

    // 4. Enter nearest intact car within 64px
    const nearest = this.findNearestCar(64);
    if (nearest) {
      this.player.inCarId = nearest.id;
      this.player.x = nearest.x;
      this.player.y = nearest.y;
      soundEngine.playDoor(true);
      this.addFloatingText(nearest.x, nearest.y - 26, 'Let’s roll!', '#38bdf8');
    }
  }

  public triggerHonk() {
    if (this.mode !== 'PLAYING' || !this.player.inCarId || this.playerDyingTimer > 0) return;
    soundEngine.unlock();
    soundEngine.playHonk();
    for (const ped of this.pedestrians) {
      if (ped.state === 'dying' || ped.state === 'dead') continue;
      const d = Math.hypot(ped.x - this.player.x, ped.y - this.player.y);
      if (d < 160) {
        ped.exclaimTimer = 0.9;
        ped.exclaimText = 'BEEP!';
        ped.dodgeTimer = 0.7;
        const away = Math.atan2(ped.y - this.player.y, ped.x - this.player.x);
        ped.vx = Math.cos(away) * 145;
        ped.vy = Math.sin(away) * 145;
      }
    }
  }

  public triggerPunch() {
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return;
    try {
      soundEngine.unlock();
      if (this.player.inCarId) {
        this.triggerHonk();
        return;
      }
      if (this.punchCooldown > 0) return;

      this.punchCooldown = 0.36;
      this.punchFlashTimer = 0.17;
      this.player.spinTimer = 0.14;
      soundEngine.playPunch();

      const fx = this.player.x + Math.cos(this.player.angle) * 26;
      const fy = this.player.y + Math.sin(this.player.angle) * 26;
      this.spawnBurst(fx, fy, '#fde047', 7, 'star');

      let landed = false;
      let provokedCrime = false;

      for (const ped of this.pedestrians) {
        if (ped.state === 'dying' || ped.state === 'dead') continue;
        const d = Math.hypot(ped.x - this.player.x, ped.y - this.player.y);
        if (d < 58) {
          this.damagePedestrian(ped, 26, Math.atan2(ped.y - this.player.y, ped.x - this.player.x), 240);
          landed = true;
          provokedCrime = true;
        }
      }

      for (const cone of this.cones) {
        const d = Math.hypot(cone.x - this.player.x, cone.y - this.player.y);
        if (d < 56) {
          const ang = Math.atan2(cone.y - this.player.y, cone.x - this.player.x);
          cone.vx = Math.cos(ang) * 230;
          cone.vy = Math.sin(ang) * 230;
          cone.spinVel = 15;
          cone.knocked = true;
          cone.resetTimer = 14;
          soundEngine.playPropBreak();
          landed = true;
        }
      }

      for (const prop of this.destructibles) {
        if (prop.broken) continue;
        if (Math.hypot(prop.x - this.player.x, prop.y - this.player.y) < 58) {
          this.damageProp(prop, 25);
          landed = true;
        }
      }

      for (const cop of this.police) {
        if (cop.exploded) continue;
        if (Math.hypot(cop.x - this.player.x, cop.y - this.player.y) < 68) {
          this.damagePoliceCar(cop, 14, Math.atan2(cop.y - this.player.y, cop.x - this.player.x));
          landed = true;
          provokedCrime = true;
        }
      }

      if (landed) {
        this.addFloatingText(fx, fy - 16, 'POW!', '#facc15');
        this.shakeMag = Math.max(this.shakeMag, 4.5);
      }
      if (provokedCrime) {
        this.addCrimeHeat(28, 'Street Brawl!');
      }
    } catch (err) {
      console.error('Punch action error:', err);
    }
  }

  public triggerAttack() {
    if (this.player.inCarId) {
      this.triggerHonk();
      return;
    }
    this.triggerPunch();
  }

  public fireWeapon(useAimPoint = true) {
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return;
    try {
      soundEngine.unlock();
      if (this.player.inCarId) return;

      if (this.activeWeapon === 'fists') {
        this.triggerPunch();
        return;
      }

      if (this.fireCooldown > 0) return;

      const weapon = this.activeWeapon;
      if (this.weaponAmmo[weapon] <= 0) {
        this.fireCooldown = 0.25;
        soundEngine.playClick();
        this.addFloatingText(this.player.x, this.player.y - 26, 'Out of Ammo!', '#94a3b8');
        this.activeWeapon = 'fists';
        return;
      }

      let aimAngle = this.player.angle;
      if (useAimPoint && this.aimWorld) {
        const dx = this.aimWorld.x - this.player.x;
        const dy = this.aimWorld.y - this.player.y;
        if (Math.hypot(dx, dy) > 8) {
          aimAngle = Math.atan2(dy, dx);
          this.player.angle = aimAngle;
        }
      }

      this.weaponAmmo[weapon] = Math.max(0, this.weaponAmmo[weapon] - 1);

      const muzzleDist = 22;
      const mx = this.player.x + Math.cos(aimAngle) * muzzleDist;
      const my = this.player.y + Math.sin(aimAngle) * muzzleDist;

      if (weapon === 'handgun') {
        this.fireCooldown = 0.32;
        const shotAngle = aimAngle + (Math.random() - 0.5) * 0.06;
        const speed = 580;
        this.bullets.push({
          id: `pb_${Date.now()}_${Math.random()}`,
          x: mx,
          y: my,
          vx: Math.cos(shotAngle) * speed,
          vy: Math.sin(shotAngle) * speed,
          angle: shotAngle,
          life: 1.0,
          fromPolice: false,
          damage: 34,
          kind: 'bullet',
        });
        soundEngine.playGunshot();
        this.spawnBurst(mx, my, '#fde047', 4, 'spark');
        this.shakeMag = Math.max(this.shakeMag, 2.5);
        this.addCrimeHeat(14, 'Shots Fired!');
      } else if (weapon === 'uzi') {
        this.fireCooldown = 0.095;
        const shotAngle = aimAngle + (Math.random() - 0.5) * 0.22;
        const speed = 600;
        this.bullets.push({
          id: `pb_${Date.now()}_${Math.random()}`,
          x: mx,
          y: my,
          vx: Math.cos(shotAngle) * speed,
          vy: Math.sin(shotAngle) * speed,
          angle: shotAngle,
          life: 0.85,
          fromPolice: false,
          damage: 14,
          kind: 'uzi',
        });
        soundEngine.playUziShot();
        this.spawnBurst(mx, my, '#fef08a', 3, 'spark');
        this.shakeMag = Math.max(this.shakeMag, 1.8);
        this.addCrimeHeat(8, 'Rapid Fire!');
      } else if (weapon === 'bazooka') {
        this.fireCooldown = 1.55;
        const speed = 420;
        this.bullets.push({
          id: `rk_${Date.now()}_${Math.random()}`,
          x: mx,
          y: my,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          angle: aimAngle,
          life: 1.55,
          fromPolice: false,
          damage: 110,
          kind: 'rocket',
          splashRadius: 125,
        });
        soundEngine.playRocketLaunch();
        this.spawnBurst(mx, my, '#fb923c', 7, 'dust');
        this.shakeMag = Math.max(this.shakeMag, 6);
        this.addCrimeHeat(28, 'Rocket Launch!');
      }

      if (this.weaponAmmo[weapon] <= 0) {
        this.addFloatingText(this.player.x, this.player.y - 36, `${WEAPON_LABELS[weapon]} Empty!`, '#fbbf24');
      }
    } catch (err) {
      console.error('Weapon fire error:', err);
    }
  }

  public startJob(type: JobType) {
    if (this.activeJob) return;
    const pad = JOB_PADS.find((p) => p.type === type) ?? JOB_PADS[0];
    // Choose a delivery destination at least 550px away from pickup
    const candidates = DELIVERY_SPOTS.filter((s) => Math.hypot(s.x - pad.x, s.y - pad.y) > 520);
    const dest = candidates[Math.floor(Math.random() * candidates.length)] ?? DELIVERY_SPOTS[0];
    const dist = Math.hypot(dest.x - pad.x, dest.y - pad.y);
    const reward = Math.round(pad.rewardRange[0] + (dist / 1600) * (pad.rewardRange[1] - pad.rewardRange[0]));
    const maxTime = Math.round(32 + dist / 46);

    const titles: Record<JobType, string> = {
      pizza: 'Hot Pizza Delivery',
      taxi: 'VIP Taxi Fare',
      package: 'Express Parcel Drop',
    };

    const alreadyAtPickup = Math.hypot(this.player.x - pad.x, this.player.y - pad.y) < 75;
    this.activeJob = {
      type,
      title: titles[type],
      phase: alreadyAtPickup ? 'dropoff' : 'pickup',
      pickup: { x: pad.x, y: pad.y },
      dropoff: { x: dest.x, y: dest.y },
      pickupLabel: pad.label,
      dropoffLabel: dest.label,
      timeLeft: maxTime,
      maxTime,
      reward,
    };
    soundEngine.playJobStart();
    this.addFloatingText(
      this.player.x,
      this.player.y - 30,
      alreadyAtPickup ? `Deliver to ${dest.label}!` : `Pick up at ${pad.label}!`,
      '#facc15',
    );
  }

  public cancelJob() {
    if (!this.activeJob) return;
    this.activeJob = null;
    this.addFloatingText(this.player.x, this.player.y - 24, 'Job canceled', '#94a3b8');
  }

  private getEffectiveCost(baseCost: number): number {
    return this.randomEvent?.type === 'sale' ? Math.round(baseCost * 0.6) : baseCost;
  }

  public buyFood(cost: number, hungerGain: number, energyGain: number, healthGain: number, label: string): boolean {
    const finalCost = this.getEffectiveCost(cost);
    if (this.save.money < finalCost) return false;
    this.save.money -= finalCost;
    this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + hungerGain);
    this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + energyGain);
    this.player.health = Math.min(this.player.maxHealth, this.player.health + healthGain);
    soundEngine.playEat();
    this.addFloatingText(this.player.x, this.player.y - 28, `${label}!`, '#4ade80');
    this.commitSave();
    return true;
  }

  public buyCarUpgrade(targetTier: number, cost: number): boolean {
    const finalCost = this.getEffectiveCost(cost);
    if (this.save.carTier >= targetTier || this.save.money < finalCost) return false;
    this.save.money -= finalCost;
    this.save.carTier = targetTier;
    this.syncPlayerCarSpecs();
    for (const c of this.cars) {
      if (c.isPlayerOwned) c.hp = c.maxHp;
    }
    soundEngine.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 16, 'star');
    this.addFloatingText(this.player.x, this.player.y - 32, 'Car Upgraded!', '#38bdf8');
    this.commitSave();
    return true;
  }

  public repairAllOwnedCars(cost = 20): boolean {
    const finalCost = this.getEffectiveCost(cost);
    if (this.save.money < finalCost) return false;
    const anyDamaged = this.cars.some((c) => c.hp < c.maxHp || c.exploded);
    if (!anyDamaged) return false;
    this.save.money -= finalCost;
    for (const c of this.cars) {
      c.hp = c.maxHp;
      c.exploded = false;
      c.respawnTimer = 0;
    }
    soundEngine.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y, '#4ade80', 12, 'star');
    this.addFloatingText(this.player.x, this.player.y - 30, 'Car Repaired!', '#4ade80');
    this.commitSave();
    return true;
  }

  public buyApartmentUpgrade(targetTier: number, cost: number): boolean {
    const finalCost = this.getEffectiveCost(cost);
    if (this.save.apartmentTier >= targetTier || this.save.money < finalCost) return false;
    this.save.money -= finalCost;
    this.save.apartmentTier = targetTier;
    this.player.maxEnergy = 100 + targetTier * 25;
    this.player.energy = this.player.maxEnergy;
    this.player.health = this.player.maxHealth;
    soundEngine.playUpgrade();
    this.spawnBurst(this.player.x, this.player.y, '#facc15', 16, 'star');
    this.addFloatingText(this.player.x, this.player.y - 32, 'Apartment Upgraded!', '#facc15');
    this.commitSave();
    return true;
  }

  public step(rawDt: number) {
    const dt = Math.min(rawDt, 0.05);
    this.timeSec += dt;

    // Gentle camera pan on Title Menu
    if (this.mode === 'TITLE_MENU') {
      this.timeOfDay = (this.timeOfDay + dt * 0.008) % 1;
      this.cameraX = 1150 + Math.cos(this.timeSec * 0.14) * 560;
      this.cameraY = 860 + Math.sin(this.timeSec * 0.19) * 340;
      this.updatePedestrians(dt);
      this.updateParticles(dt);
      soundEngine.updateEngine(false, 0);
      soundEngine.tickRadio(false);
      return;
    }

    if (this.mode !== 'PLAYING') {
      soundEngine.updateEngine(false, 0);
      soundEngine.tickRadio(false);
      return;
    }

    soundEngine.tickRadio(true);

    // Handle non-graphic spin-and-fall player death animation before showing WASTED
    if (this.playerDyingTimer > 0) {
      this.playerDyingTimer = Math.max(0, this.playerDyingTimer - dt);
      this.player.angle += dt * 11;
      this.updateShockwaves(dt);
      this.updateParticles(dt);
      this.updateCamera(dt);
      soundEngine.updateEngine(false, 0);
      if (this.playerDyingTimer <= 0) {
        this.triggerWastedScreen();
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.punchCooldown > 0) this.punchCooldown = Math.max(0, this.punchCooldown - dt);
    if (this.punchFlashTimer > 0) this.punchFlashTimer = Math.max(0, this.punchFlashTimer - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    // Hold-to-fire automatic support for Uzi (and tap repeat)
    if (this.isFiring && !this.player.inCarId && this.activeWeapon === 'uzi' && this.fireCooldown <= 0) {
      this.fireWeapon(true);
    }

    // Day/Night cycle (~90 seconds per full day)
    const prevTimeOfDay = this.timeOfDay;
    this.timeOfDay = (this.timeOfDay + dt / 95) % 1;
    if (this.timeOfDay < prevTimeOfDay) {
      this.save.dayCount += 1;
      const rentBonus = this.save.apartmentTier === 2 ? 90 : this.save.apartmentTier === 1 ? 45 : 15;
      this.save.money += rentBonus;
      this.addFloatingText(this.player.x, this.player.y - 36, `Day ${this.save.dayCount}! +$${rentBonus}`, '#fde047');
      this.commitSave();
    }

    // Update needs
    this.updateNeeds(dt);
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return;

    // Update Player (walking or driving)
    if (this.player.inCarId) {
      this.updateDriving(dt);
    } else {
      this.isPlayerAccelerating = false;
      this.updateWalking(dt);
      soundEngine.updateEngine(false, 0);
    }
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return;

    // Update non-driven cars (coasting, smoke, respawn)
    for (const car of this.cars) {
      if (car.id !== this.player.inCarId) {
        this.updateCoastCar(car, dt);
      }
      this.updateCarSmokeAndRespawn(car, dt);
    }

    // Check Hideout shade
    this.player.hiddenInShade = HIDEOUT_ZONES.some(
      (h) => Math.hypot(this.player.x - h.x, this.player.y - h.y) <= h.r,
    );

    // Update Pickups, Props, Cones, Pedestrians, Police, Bullets, Shockwaves, Jobs, Events, Particles
    this.updateWeaponPickups(dt);
    this.updateDestructibles(dt);
    this.updateCones(dt);
    this.updatePedestrians(dt);
    this.updatePoliceAndWanted(dt);
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return;
    this.updateBullets(dt);
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return;
    this.updateShockwaves(dt);
    this.updateActiveJob(dt);
    this.updateRandomEvent(dt);
    this.updateParticles(dt);
    if (this.npcBubble) {
      this.npcBubble.timer -= dt;
      if (this.npcBubble.timer <= 0) {
        this.npcBubble = null;
      }
    }
    this.updateCamera(dt);
  }

  private updateNeeds(dt: number) {
    // Hunger and Energy drain gently
    const moving = Math.hypot(this.player.vx, this.player.vy) > 15;
    const hungerRate = this.player.inCarId ? 0.55 : moving ? 0.95 : 0.4;
    this.player.hunger = Math.max(0, this.player.hunger - hungerRate * dt);

    if (this.player.inCarId) {
      this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 3.2 * dt);
    } else if (moving) {
      this.player.energy = Math.max(0, this.player.energy - 1.35 * dt);
    } else {
      const home = BUILDINGS[0];
      const nearHome =
        Math.hypot(this.player.x - (home.x + home.w / 2), this.player.y - (home.y + home.h / 2)) < 210;
      const recovery = nearHome ? 9 + this.save.apartmentTier * 5 : 4.2 + this.save.apartmentTier * 1.5;
      this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + recovery * dt);
    }

    if (this.player.hunger <= 0) {
      this.player.health = Math.max(0, this.player.health - 2.6 * dt);
    } else if (this.player.hunger > 55 && this.player.energy > 40 && this.wantedLevel === 0) {
      this.player.health = Math.min(this.player.maxHealth, this.player.health + 1.2 * dt);
    }

    if (this.player.health <= 0) {
      this.startPlayerDeath('You ran out of health! Grab snacks or heal up.');
    }
  }

  private getMoveVector(): Vec2 {
    let ix = this.input.joyX;
    let iy = this.input.joyY;
    if (this.input.left) ix -= 1;
    if (this.input.right) ix += 1;
    if (this.input.up) iy -= 1;
    if (this.input.down) iy += 1;
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    return { x: ix, y: iy };
  }

  private updateWalking(dt: number) {
    if (this.player.spinTimer > 0) this.player.spinTimer = Math.max(0, this.player.spinTimer - dt);
    if (this.player.invulnTimer > 0) this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);

    const mv = this.getMoveVector();
    const tiredFactor = this.player.energy < 15 ? 0.68 : 1;
    const maxWalk = 195 * tiredFactor;
    this.player.vx = mv.x * maxWalk;
    this.player.vy = mv.y * maxWalk;

    if (Math.hypot(mv.x, mv.y) > 0.12) {
      if (!this.isFiring) {
        this.player.angle = Math.atan2(mv.y, mv.x);
      }
      this.player.walkCycle += dt * 13;
    }

    const nx = this.player.x + this.player.vx * dt;
    const ny = this.player.y + this.player.vy * dt;

    if (!this.collidesStatic(nx, this.player.y, 13)) {
      this.player.x = Math.min(OCEAN_X - 14, Math.max(20, nx));
    }
    if (!this.collidesStatic(this.player.x, ny, 13)) {
      this.player.y = Math.min(WORLD_H - 20, Math.max(20, ny));
    }

    // Auto-start job if walking onto a job pad while idle
    if (!this.activeJob) {
      const pad = this.getNearJobPad();
      if (pad && Math.hypot(this.player.x - pad.x, this.player.y - pad.y) < 36) {
        this.startJob(pad.type);
      }
    }
  }

  private updateDriving(dt: number) {
    const car = this.cars.find((c) => c.id === this.player.inCarId);
    if (!car || car.exploded) {
      this.player.inCarId = null;
      this.isPlayerAccelerating = false;
      return;
    }

    if (car.spinTimer > 0) car.spinTimer = Math.max(0, car.spinTimer - dt);

    const mv = this.getMoveVector();
    const hasJoystick = Math.hypot(this.input.joyX, this.input.joyY) > 0.12;
    const tierBonus = car.isPlayerOwned ? this.save.carTier * 88 : 0;
    const baseMaxFwd = (car.kind === 'van' ? 315 : 360) + tierBonus;
    const stalled = car.hp <= 0;
    const maxFwd = stalled ? 0 : car.hp < 65 ? baseMaxFwd * 0.78 : baseMaxFwd;
    const accel = stalled ? 0 : 420 + (car.isPlayerOwned ? this.save.carTier * 110 : 0);

    if (stalled) {
      this.isPlayerAccelerating = false;
      car.speed *= Math.pow(0.08, dt);
      if (Math.abs(car.speed) < 4) car.speed = 0;
    } else if (hasJoystick) {
      const mag = Math.min(1, Math.hypot(mv.x, mv.y));
      this.isPlayerAccelerating = mag > 0.15;
      const targetAngle = Math.atan2(mv.y, mv.x);
      let diff = targetAngle - car.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      car.angle += Math.max(-4.6 * dt, Math.min(4.6 * dt, diff * 6 * dt));
      car.speed += (mag * maxFwd - car.speed) * Math.min(1, dt * 3.6);
    } else {
      let throttle = 0;
      if (this.input.up) throttle += 1;
      if (this.input.down) throttle -= 1;
      this.isPlayerAccelerating = throttle !== 0;

      if (throttle > 0) {
        car.speed += accel * dt;
      } else if (throttle < 0) {
        if (car.speed > 20) {
          car.speed -= accel * 1.45 * dt;
        } else {
          car.speed -= accel * 0.72 * dt;
        }
      } else {
        car.speed *= Math.pow(0.18, dt);
        if (Math.abs(car.speed) < 4) car.speed = 0;
      }

      car.speed = Math.max(-165, Math.min(maxFwd, car.speed));

      let steerInput = 0;
      if (this.input.left) steerInput -= 1;
      if (this.input.right) steerInput += 1;
      if (steerInput !== 0 && Math.abs(car.speed) > 12) {
        const dirSign = car.speed >= 0 ? 1 : -1;
        const turnRate = 3.2 * Math.min(1, Math.abs(car.speed) / 140);
        car.angle += steerInput * turnRate * dirSign * dt;
      }
    }

    // Apply slight arcade drift inertia
    const targetVx = Math.cos(car.angle) * car.speed;
    const targetVy = Math.sin(car.angle) * car.speed;
    const prevX = car.x;
    const prevY = car.y;

    const grip = Math.abs(car.speed) > 260 ? 5.5 : 8.5;
    car.vx += (targetVx - car.vx) * Math.min(1, grip * dt);
    car.vy += (targetVy - car.vy) * Math.min(1, grip * dt);

    // Skid marks on sharp drift
    const lateral = Math.abs(Math.sin(car.angle) * car.vx - Math.cos(car.angle) * car.vy);
    if (lateral > 68 && Math.abs(car.speed) > 160) {
      this.skids.push({ x1: prevX, y1: prevY, x2: prevX + car.vx * dt, y2: prevY + car.vy * dt, alpha: 0.7 });
      if (this.skids.length > 140) this.skids.shift();
    }

    const nx = car.x + car.vx * dt;
    const ny = car.y + car.vy * dt;

    // Smash through destructible bins & fences when driving fast
    const carSpd = Math.hypot(car.vx, car.vy);
    if (carSpd > 75) {
      for (const prop of this.destructibles) {
        if (prop.broken) continue;
        if (Math.hypot(prop.x - nx, prop.y - ny) < 32) {
          this.damageProp(prop, 50);
          car.speed *= 0.88;
        }
      }
    }

    let hitStatic = false;
    if (!this.collidesStatic(nx, car.y, 20)) {
      car.x = Math.min(OCEAN_X - 24, Math.max(28, nx));
    } else {
      car.vx *= -0.45;
      car.speed *= -0.35;
      hitStatic = true;
    }

    if (!this.collidesStatic(car.x, ny, 20)) {
      car.y = Math.min(WORLD_H - 28, Math.max(28, ny));
    } else {
      car.vy *= -0.45;
      car.speed *= -0.35;
      hitStatic = true;
    }

    if (hitStatic && Math.abs(car.speed) > 120) {
      this.damageCar(car, 10);
      this.triggerImpact(car.x, car.y, 5, '#fbbf24');
      if (car.exploded) return;
    }

    // Collisions with other parked cars
    for (const other of this.cars) {
      if (other.id === car.id) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 40) {
        const push = (40 - dist) * 0.6;
        const nxDir = dx / dist;
        const nyDir = dy / dist;
        other.x += nxDir * push;
        other.y += nyDir * push;
        other.vx += nxDir * Math.max(90, Math.abs(car.speed) * 0.65);
        other.vy += nyDir * Math.max(90, Math.abs(car.speed) * 0.65);
        car.x -= nxDir * push * 0.5;
        car.y -= nyDir * push * 0.5;
        if (Math.abs(car.speed) > 110) {
          this.damageCar(car, 7);
          this.damageCar(other, 14);
          this.triggerImpact((car.x + other.x) / 2, (car.y + other.y) / 2, 7, '#f87171');
          car.speed *= 0.45;
          this.addCrimeHeat(22, 'Fender Bender!');
          if (car.exploded) return;
        }
      }
    }

    // Sync player position to car
    this.player.x = car.x;
    this.player.y = car.y;
    this.player.vx = car.vx;
    this.player.vy = car.vy;
    this.player.angle = car.angle;

    // Engine hum
    soundEngine.updateEngine(true, Math.abs(car.speed) / 420);

    // Speeding check! (> 335 px/s triggers speeding offense after short grace)
    if (Math.abs(car.speed) > 335) {
      this.speedOffenseTimer += dt;
      if (this.speedOffenseTimer > 1.35) {
        this.speedOffenseTimer = 0;
        this.addCrimeHeat(32, 'Speeding!');
      }
    } else {
      this.speedOffenseTimer = Math.max(0, this.speedOffenseTimer - dt);
    }

    // Auto-start job if driving onto a job pad while idle
    if (!this.activeJob) {
      const pad = this.getNearJobPad();
      if (pad && Math.hypot(this.player.x - pad.x, this.player.y - pad.y) < 48) {
        this.startJob(pad.type);
      }
    }
  }

  private updateCoastCar(car: Car, dt: number) {
    if (car.spinTimer > 0) {
      car.spinTimer = Math.max(0, car.spinTimer - dt);
      car.angle += 7.5 * dt;
    }
    if (Math.hypot(car.vx, car.vy) < 4) {
      car.vx = 0;
      car.vy = 0;
      return;
    }
    const nx = car.x + car.vx * dt;
    const ny = car.y + car.vy * dt;
    if (!this.collidesStatic(nx, car.y, 20)) {
      car.x = Math.min(OCEAN_X - 24, Math.max(28, nx));
    } else {
      car.vx *= -0.5;
    }
    if (!this.collidesStatic(car.x, ny, 20)) {
      car.y = Math.min(WORLD_H - 28, Math.max(28, ny));
    } else {
      car.vy *= -0.5;
    }
    car.vx *= Math.pow(0.08, dt);
    car.vy *= Math.pow(0.08, dt);
  }

  private updateCarSmokeAndRespawn(car: Car, dt: number) {
    if (car.exploded) {
      if ((car.respawnTimer ?? 0) > 0) {
        car.respawnTimer = (car.respawnTimer ?? 0) - dt;
        if ((car.respawnTimer ?? 0) <= 0) {
          car.exploded = false;
          car.hp = car.maxHp;
          car.vx = 0;
          car.vy = 0;
          car.speed = 0;
        }
      }
      return;
    }

    if (car.hp > 0 && car.hp <= 45) {
      car.smokeTimer = (car.smokeTimer ?? 0) - dt;
      if ((car.smokeTimer ?? 0) <= 0) {
        car.smokeTimer = 0.16;
        const hoodX = car.x + Math.cos(car.angle) * 14;
        const hoodY = car.y + Math.sin(car.angle) * 14;
        this.particles.push({
          x: hoodX + (Math.random() - 0.5) * 8,
          y: hoodY + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 18,
          vy: -24 - Math.random() * 18,
          life: 0.6,
          maxLife: 0.6,
          size: 4.5 + Math.random() * 3.5,
          color: car.hp <= 22 ? '#475569' : '#94a3b8',
          kind: 'dust',
        });
      }
    }
  }

  private updateWeaponPickups(dt: number) {
    try {
      for (const p of this.weaponPickups) {
        if (!p.available) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) {
            p.available = true;
            if (p.source === 'crate') {
              const rolled = pickRandomCrateWeapon();
              p.weapon = rolled.weapon;
              p.ammo = rolled.ammo;
              p.label = rolled.label;
            }
          }
          continue;
        }

        if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < 36) {
          this.weaponUnlocked[p.weapon] = true;
          this.weaponAmmo[p.weapon] = Math.min(WEAPON_MAX_AMMO[p.weapon], this.weaponAmmo[p.weapon] + p.ammo);
          if (this.activeWeapon === 'fists') {
            this.activeWeapon = p.weapon;
          }
          p.available = false;
          p.respawnTimer = p.source === 'crate' ? 150 : 45;
          soundEngine.playPickup();
          this.spawnBurst(p.x, p.y, '#c084fc', 10, 'star');
          this.addFloatingText(p.x, p.y - 26, `+${p.ammo} ${WEAPON_LABELS[p.weapon]}`, '#c084fc');
        }
      }
    } catch (err) {
      console.error('Weapon pickup error:', err);
    }
  }

  private updateDestructibles(dt: number) {
    for (const prop of this.destructibles) {
      if (prop.broken) {
        prop.resetTimer -= dt;
        if (prop.resetTimer <= 0) {
          prop.broken = false;
          prop.hp = prop.maxHp;
        }
      }
    }
  }

  private updateCones(dt: number) {
    const playerSpeed = Math.hypot(this.player.vx, this.player.vy);
    const hitR = this.player.inCarId ? 27 : 18;
    for (const cone of this.cones) {
      const d = Math.hypot(cone.x - this.player.x, cone.y - this.player.y);
      if (d < hitR && playerSpeed > 45) {
        const ang = Math.atan2(cone.y - this.player.y, cone.x - this.player.x);
        cone.vx = Math.cos(ang) * Math.max(160, playerSpeed * 1.15);
        cone.vy = Math.sin(ang) * Math.max(160, playerSpeed * 1.15);
        cone.spinVel = (Math.random() > 0.5 ? 1 : -1) * 14;
        if (!cone.knocked) {
          cone.knocked = true;
          cone.resetTimer = 14;
          soundEngine.playBonk();
          this.spawnBurst(cone.x, cone.y, '#fb923c', 7, 'spark');
          if (this.player.inCarId) {
            this.addCrimeHeat(28, 'Cone Smashed!');
          }
        }
      }

      if (Math.hypot(cone.vx, cone.vy) > 4) {
        cone.x = Math.min(OCEAN_X - 18, Math.max(18, cone.x + cone.vx * dt));
        cone.y = Math.min(WORLD_H - 18, Math.max(18, cone.y + cone.vy * dt));
        cone.angle += cone.spinVel * dt;
        cone.vx *= Math.pow(0.06, dt);
        cone.vy *= Math.pow(0.06, dt);
        cone.spinVel *= Math.pow(0.1, dt);
      }

      if (cone.knocked) {
        cone.resetTimer -= dt;
        if (cone.resetTimer <= 0) {
          cone.knocked = false;
        }
      }
    }
  }

  private updatePedestrians(dt: number) {
    const playerSpeed = Math.hypot(this.player.vx, this.player.vy);
    for (const ped of this.pedestrians) {
      if (ped.exclaimTimer > 0) ped.exclaimTimer = Math.max(0, ped.exclaimTimer - dt);
      if (ped.dodgeTimer > 0) ped.dodgeTimer = Math.max(0, ped.dodgeTimer - dt);
      if (ped.bounceTimer > 0) ped.bounceTimer = Math.max(0, ped.bounceTimer - dt);
      if (ped.punchCooldown > 0) ped.punchCooldown = Math.max(0, ped.punchCooldown - dt);

      if (ped.state === 'dead') {
        ped.respawnTimer -= dt;
        if (ped.respawnTimer <= 0) {
          const spot = this.pickPedestrianTarget(ped);
          ped.x = spot.x;
          ped.y = spot.y;
          ped.vx = 0;
          ped.vy = 0;
          ped.hp = ped.maxHp;
          ped.state = 'calm';
          ped.hostileTimer = 0;
          ped.exclaimText = undefined;
          ped.exclaimTimer = 0;
          ped.target = this.pickPedestrianTarget(ped);
        }
        continue;
      }

      if (ped.state === 'dying') {
        ped.deathTimer -= dt;
        ped.angle += dt * 11;
        ped.x += ped.vx * dt;
        ped.y += ped.vy * dt;
        ped.vx *= Math.pow(0.08, dt);
        ped.vy *= Math.pow(0.08, dt);
        if (ped.deathTimer <= 0) {
          ped.state = 'dead';
          ped.respawnTimer = 25;
        }
        continue;
      }

      const distPlayer = Math.hypot(ped.x - this.player.x, ped.y - this.player.y);

      // Dodge approaching cars!
      if (this.player.inCarId && distPlayer < 110 && playerSpeed > 95) {
        const away = Math.atan2(ped.y - this.player.y, ped.x - this.player.x);
        ped.vx = Math.cos(away) * 155;
        ped.vy = Math.sin(away) * 155;
        ped.dodgeTimer = 0.55;
        if (ped.exclaimTimer <= 0) {
          ped.exclaimTimer = 0.85;
          ped.exclaimText = 'WHOA!';
        }
      }

      // Gentle cartoon bounce / hit by fast car
      const hitDist = this.player.inCarId ? 28 : 20;
      if (distPlayer < hitDist && distPlayer > 0.1 && ped.bounceTimer <= 0) {
        const away = Math.atan2(ped.y - this.player.y, ped.x - this.player.x);
        if (this.player.inCarId && playerSpeed > 75) {
          this.damagePedestrian(ped, 35, away, 260);
          this.addCrimeHeat(38, 'Watch the sidewalk!');
        } else {
          ped.vx = Math.cos(away) * 200;
          ped.vy = Math.sin(away) * 200;
          ped.bounceTimer = 0.7;
          ped.exclaimTimer = 0.9;
          ped.exclaimText = 'HEY!';
          soundEngine.playBonk();
          this.spawnBurst(ped.x, ped.y, '#fde047', 6, 'star');
        }
      }

      if (this.npcBubble && this.npcBubble.pedId === ped.id && this.npcBubble.timer > 0) {
        ped.vx = 0;
        ped.vy = 0;
        ped.angle = Math.atan2(this.player.y - ped.y, this.player.x - ped.x);
      } else if (ped.dodgeTimer <= 0 && ped.bounceTimer <= 0) {
        if (ped.state === 'flee') {
          ped.hostileTimer -= dt;
          const away = Math.atan2(ped.y - this.player.y, ped.x - this.player.x);
          ped.vx = Math.cos(away) * 152;
          ped.vy = Math.sin(away) * 152;
          if (ped.hostileTimer <= 0 || distPlayer > 440) {
            ped.state = 'calm';
            ped.target = this.pickPedestrianTarget(ped);
          }
        } else if (ped.state === 'fight') {
          ped.hostileTimer -= dt;
          if (this.player.inCarId || ped.hostileTimer <= 0 || distPlayer > 360) {
            ped.state = 'flee';
            ped.hostileTimer = 5;
          } else if (distPlayer > 32) {
            const toward = Math.atan2(this.player.y - ped.y, this.player.x - ped.x);
            ped.vx = Math.cos(toward) * 124;
            ped.vy = Math.sin(toward) * 124;
          } else {
            ped.vx = 0;
            ped.vy = 0;
            ped.angle = Math.atan2(this.player.y - ped.y, this.player.x - ped.x);
            if (ped.punchCooldown <= 0 && this.playerDyingTimer <= 0) {
              ped.punchCooldown = 0.95;
              this.damagePlayer(6, 'Knocked out in a street brawl!');
              soundEngine.playPunch();
              this.spawnBurst(this.player.x, this.player.y, '#fde047', 5, 'star');
              this.addFloatingText(this.player.x, this.player.y - 24, 'POW! -6', '#fb7185');
            }
          }
        } else {
          const toTarget = Math.hypot(ped.target.x - ped.x, ped.target.y - ped.y);
          if (toTarget < 18) {
            ped.target = this.pickPedestrianTarget(ped);
          }
          const ang = Math.atan2(ped.target.y - ped.y, ped.target.x - ped.x);
          ped.vx = Math.cos(ang) * 48;
          ped.vy = Math.sin(ang) * 48;
        }
      }

      if (Math.hypot(ped.vx, ped.vy) > 4) {
        ped.angle = Math.atan2(ped.vy, ped.vx);
        ped.walkPhase += dt * (ped.state === 'flee' ? 14 : 9);
      }

      const nx = ped.x + ped.vx * dt;
      const ny = ped.y + ped.vy * dt;
      if (!this.collidesStatic(nx, ped.y, 11)) {
        ped.x = Math.min(OCEAN_X - 18, Math.max(20, nx));
      } else {
        ped.target = this.pickPedestrianTarget(ped);
      }
      if (!this.collidesStatic(ped.x, ny, 11)) {
        ped.y = Math.min(WORLD_H - 20, Math.max(20, ny));
      } else {
        ped.target = this.pickPedestrianTarget(ped);
      }
    }
  }

  private damagePedestrian(ped: Pedestrian, amount: number, knockAngle: number, knockSpeed = 210) {
    if (ped.state === 'dying' || ped.state === 'dead') return;
    ped.hp = Math.max(0, ped.hp - amount);
    ped.vx = Math.cos(knockAngle) * knockSpeed;
    ped.vy = Math.sin(knockAngle) * knockSpeed;
    ped.bounceTimer = 0.45;
    this.spawnBurst(ped.x, ped.y, '#fde047', 6, 'star');

    if (ped.hp <= 0) {
      ped.state = 'dying';
      ped.deathTimer = 0.85;
      ped.exclaimTimer = 0.6;
      ped.exclaimText = 'POOF!';
      soundEngine.playPoof();
      this.spawnBurst(ped.x, ped.y, '#fde047', 12, 'star');
      this.addFloatingText(ped.x, ped.y - 24, 'POOF!', '#fde047');
      return;
    }

    if (ped.state === 'calm') {
      const fightBack = Math.random() < 0.42;
      ped.state = fightBack ? 'fight' : 'flee';
      ped.hostileTimer = fightBack ? 10 : 7;
      ped.exclaimTimer = 1.4;
      ped.exclaimText = fightBack
        ? Math.random() > 0.5
          ? 'HEY!'
          : 'TAKE THIS!'
        : Math.random() > 0.5
        ? 'AAAH!'
        : 'RUN!';
    } else {
      ped.hostileTimer = Math.max(ped.hostileTimer, 6);
      ped.exclaimTimer = 1.1;
    }
  }

  private damageProp(prop: DestructibleProp, amount: number) {
    if (prop.broken) return;
    prop.hp = Math.max(0, prop.hp - amount);
    this.spawnBurst(prop.x, prop.y, prop.kind === 'bin' ? '#94a3b8' : '#d97706', 5, 'spark');
    if (prop.hp <= 0) {
      prop.broken = true;
      prop.resetTimer = 45;
      soundEngine.playPropBreak();
      this.spawnBurst(prop.x, prop.y, prop.kind === 'bin' ? '#64748b' : '#b45309', 10, 'star');
    } else {
      soundEngine.playBonk();
    }
  }

  private damageCar(car: Car, amount: number) {
    if (car.exploded) return;
    const prevHp = car.hp;
    car.hp = Math.max(0, car.hp - amount);
    if (prevHp > 0 && car.hp <= 0) {
      this.explodeCar(car);
    }
  }

  private explodeCar(car: Car) {
    if (car.exploded) return;
    car.exploded = true;
    car.hp = 0;
    car.speed = 0;
    car.respawnTimer = 40;
    if (this.player.inCarId === car.id) {
      this.player.inCarId = null;
      this.isPlayerAccelerating = false;
      this.damagePlayer(45, 'Caught in a car explosion!');
    }
    this.triggerExplosion(car.x, car.y, 95, 65, true);
  }

  private damagePoliceCar(cop: PoliceCar, amount: number, knockAngle?: number) {
    if (cop.exploded) return;
    cop.hp = Math.max(0, cop.hp - amount);
    if (knockAngle !== undefined) {
      cop.vx += Math.cos(knockAngle) * 110;
      cop.vy += Math.sin(knockAngle) * 110;
    }
    this.spawnBurst(cop.x, cop.y, '#60a5fa', 6, 'spark');
    if (cop.hp <= 0) {
      cop.exploded = true;
      cop.speed = 0;
      cop.fireCooldown = 5.0; // reuse as charred wreck timer before despawning
      this.triggerExplosion(cop.x, cop.y, 100, 70, true);
    }
  }

  private triggerExplosion(x: number, y: number, radius: number, maxDamage: number, shake = true) {
    try {
      soundEngine.playExplosion();
      if (shake) {
        this.shakeMag = Math.max(this.shakeMag, 14);
      }
      this.shockwaves.push({
        x,
        y,
        radius: 12,
        maxRadius: radius,
        life: 0.42,
        maxLife: 0.42,
        color: '#f97316',
      });
      this.addWorldMark(x, y, radius * 0.42, 'scorch', 0.7);
      this.spawnBurst(x, y, '#fb923c', 16, 'spark');
      this.spawnBurst(x, y, '#fde047', 10, 'star');
      this.addFloatingText(x, y - 30, 'BOOM!', '#f97316');

      for (const ped of this.pedestrians) {
        if (ped.state === 'dying' || ped.state === 'dead') continue;
        const d = Math.hypot(ped.x - x, ped.y - y);
        if (d < radius) {
          const factor = 1 - d / radius;
          const ang = Math.atan2(ped.y - y, ped.x - x);
          this.damagePedestrian(ped, Math.round(maxDamage * factor + 20), ang, 310);
        }
      }

      for (const prop of this.destructibles) {
        if (prop.broken) continue;
        if (Math.hypot(prop.x - x, prop.y - y) < radius) {
          this.damageProp(prop, maxDamage);
        }
      }

      for (const cone of this.cones) {
        const d = Math.hypot(cone.x - x, cone.y - y);
        if (d < radius) {
          const ang = Math.atan2(cone.y - y, cone.x - x);
          cone.vx = Math.cos(ang) * 320;
          cone.vy = Math.sin(ang) * 320;
          cone.spinVel = 18;
          cone.knocked = true;
          cone.resetTimer = 16;
        }
      }

      for (const car of this.cars) {
        const d = Math.hypot(car.x - x, car.y - y);
        if (d < radius && d > 1) {
          const factor = Math.max(0.25, 1 - d / radius);
          const ang = Math.atan2(car.y - y, car.x - x);
          car.vx += Math.cos(ang) * 260 * factor;
          car.vy += Math.sin(ang) * 260 * factor;
          car.spinTimer = 0.35;
          if (!car.exploded) {
            this.damageCar(car, Math.round(maxDamage * factor * 0.85));
          }
        }
      }

      for (const cop of this.police) {
        if (cop.exploded) continue;
        const d = Math.hypot(cop.x - x, cop.y - y);
        if (d < radius && d > 1) {
          const factor = Math.max(0.25, 1 - d / radius);
          const ang = Math.atan2(cop.y - y, cop.x - x);
          cop.vx += Math.cos(ang) * 240 * factor;
          cop.vy += Math.sin(ang) * 240 * factor;
          this.damagePoliceCar(cop, Math.round(maxDamage * factor * 0.9), ang);
        }
      }

      const playerDist = Math.hypot(this.player.x - x, this.player.y - y);
      if (playerDist < radius * 0.78 && this.playerDyingTimer <= 0 && this.player.invulnTimer <= 0) {
        const factor = Math.max(0.2, 1 - playerDist / (radius * 0.85));
        this.damagePlayer(Math.round(maxDamage * 0.45 * factor), 'Blasted by an explosion!');
      }
    } catch (err) {
      console.error('Explosion error:', err);
    }
  }

  private damagePlayer(amount: number, reason: string) {
    if (this.playerDyingTimer > 0 || this.player.invulnTimer > 0 || this.mode !== 'PLAYING') return;
    this.player.health = Math.max(0, this.player.health - amount);
    if (this.player.health <= 0) {
      this.startPlayerDeath(reason);
    }
  }

  private startPlayerDeath(reason: string) {
    if (this.playerDyingTimer > 0 || this.mode !== 'PLAYING') return;
    this.player.health = 0;
    this.player.inCarId = null;
    this.isPlayerAccelerating = false;
    this.isFiring = false;
    this.playerDyingTimer = 0.95;
    this.wastedReason = reason;
    soundEngine.stopAllContinuous();
    soundEngine.playPoof();
    this.spawnBurst(this.player.x, this.player.y, '#fde047', 14, 'star');
    this.addFloatingText(this.player.x, this.player.y - 26, 'POOF!', '#fde047');
  }

  private triggerWastedScreen() {
    try {
      const penalty = Math.min(this.save.money, Math.min(60, Math.max(15, Math.round(this.save.money * 0.08))));
      this.save.money = Math.max(0, this.save.money - penalty);
      this.lastWastedPenalty = penalty;
      this.activeJob = null;
      this.wantedLevel = 0;
      this.wantedHeat = 0;
      this.wantedCooldown = 0;
      this.bustTimer = 0;
      this.bullets = [];
      this.clearInput();
      soundEngine.stopAllContinuous();
      soundEngine.playWasted();
      this.mode = 'WASTED';
      this.commitSave();
    } catch (err) {
      console.error('Wasted trigger error:', err);
      this.mode = 'WASTED';
    }
  }

  private addWorldMark(x: number, y: number, radius: number, kind: WorldMark['kind'], alpha: number) {
    this.worldMarks.push({ x, y, radius, kind, alpha });
    if (this.worldMarks.length > 90) {
      this.worldMarks.shift();
    }
  }

  private updateShockwaves(dt: number) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const progress = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 12 + (sw.maxRadius - 12) * progress;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private pickPedestrianTarget(ped: Pedestrian): Vec2 {
    if (ped.zone === 'beach') {
      return {
        x: BEACH_SAND_X + 35 + Math.random() * 210,
        y: 160 + Math.random() * (WORLD_H - 320),
      };
    }
    if (ped.zone === 'park') {
      return {
        x: PARK_RECT.x + 40 + Math.random() * (PARK_RECT.w - 80),
        y: PARK_RECT.y + 40 + Math.random() * (PARK_RECT.h - 80),
      };
    }
    // Sidewalk roaming
    const useH = Math.random() > 0.5;
    if (useH) {
      const ry = ROAD_H[Math.floor(Math.random() * ROAD_H.length)];
      return {
        x: 150 + Math.random() * (BEACH_SAND_X - 250),
        y: ry + (Math.random() > 0.5 ? 78 : -78),
      };
    }
    const rx = ROAD_V[Math.floor(Math.random() * ROAD_V.length)];
    return {
      x: rx + (Math.random() > 0.5 ? 78 : -78),
      y: 150 + Math.random() * (WORLD_H - 300),
    };
  }

  public addCrimeHeat(amount: number, reason: string) {
    try {
      this.wantedHeat = Math.min(120, this.wantedHeat + amount);
      this.wantedCooldown = WANTED_DECAY_SECONDS;
      const prevLevel = this.wantedLevel;
      if (this.wantedHeat >= 90) this.wantedLevel = 3;
      else if (this.wantedHeat >= 50) this.wantedLevel = 2;
      else if (this.wantedHeat >= 22) this.wantedLevel = 1;

      if (this.wantedLevel > prevLevel) {
        soundEngine.playWantedUp();
        this.addFloatingText(this.player.x, this.player.y - 38, `${reason} ★${this.wantedLevel}`, '#f87171');
      }
    } catch (err) {
      console.error('Crime heat update error:', err);
    }
  }

  private updatePoliceAndWanted(dt: number) {
    try {
      // Remove exploded police wrecks after 5s
      for (let i = this.police.length - 1; i >= 0; i--) {
        const cop = this.police[i];
        if (cop.exploded) {
          cop.fireCooldown -= dt;
          if (cop.fireCooldown <= 0) {
            this.police.splice(i, 1);
          }
        }
      }

      // Keep 1 peaceful patrol cruiser when wantedLevel === 0, or wantedLevel alerted cruisers when provoked
      const desiredCount = this.wantedLevel === 0 ? 1 : this.wantedLevel;
      const activeCount = this.police.filter((c) => !c.exploded).length;
      if (activeCount < desiredCount) {
        for (let i = activeCount; i < desiredCount; i++) {
          this.spawnPoliceCar(this.wantedLevel > 0);
        }
      } else if (activeCount > desiredCount) {
        let toTrim = activeCount - desiredCount;
        for (let i = this.police.length - 1; i >= 0 && toTrim > 0; i--) {
          if (!this.police[i].exploded) {
            this.police.splice(i, 1);
            toTrim -= 1;
          }
        }
      }

      if (this.wantedLevel === 0) {
        this.wantedHeat = Math.max(0, this.wantedHeat - dt * 6);
        this.bustTimer = 0;
        soundEngine.tickPoliceSiren(this.timeSec, false);

        for (const cop of this.police) {
          if (cop.exploded) continue;
          cop.alerted = false;
          this.stepPoliceCarMovement(cop, dt, false);

          const dist = Math.hypot(this.player.x - cop.x, this.player.y - cop.y);
          if (dist < 44) {
            const pSpd = Math.hypot(this.player.vx, this.player.vy);
            if (this.player.inCarId && pSpd > 65) {
              const away = Math.atan2(this.player.y - cop.y, this.player.x - cop.x);
              const playerCar = this.cars.find((c) => c.id === this.player.inCarId);
              if (playerCar) {
                playerCar.vx += Math.cos(away) * 140;
                playerCar.vy += Math.sin(away) * 140;
                playerCar.speed *= 0.5;
              }
              this.triggerImpact(cop.x, cop.y, 6, '#60a5fa');
              this.addCrimeHeat(34, 'Hit Police Cruiser!');
            }
          }
        }
        return;
      }

      let anyCopClose = false;
      let minCopDist = Infinity;

      for (const cop of this.police) {
        if (cop.exploded) continue;
        if (cop.hp <= 45 && Math.random() < dt * 7) {
          this.particles.push({
            x: cop.x + Math.cos(cop.angle) * 12,
            y: cop.y + Math.sin(cop.angle) * 12,
            vx: (Math.random() - 0.5) * 18,
            vy: -24,
            life: 0.5,
            maxLife: 0.5,
            size: 4.5,
            color: '#64748b',
            kind: 'dust',
          });
        }

        const dx = this.player.x - cop.x;
        const dy = this.player.y - cop.y;
        const dist = Math.hypot(dx, dy);
        if (dist < minCopDist) minCopDist = dist;

        const hasSight = !this.player.hiddenInShade && !this.isRayBlocked(cop.x, cop.y, this.player.x, this.player.y, 16);
        if (dist < 520 && !this.player.hiddenInShade) {
          anyCopClose = true;
          cop.alerted = true;
        } else if (dist > 640 || this.player.hiddenInShade) {
          cop.alerted = false;
        }

        const activelyChasing = !this.player.hiddenInShade;
        this.stepPoliceCarMovement(cop, dt, activelyChasing);

        // Police handgun firing when provoked, alerted, in range, and line-of-sight is clear
        if (cop.fireCooldown > 0) {
          cop.fireCooldown = Math.max(0, cop.fireCooldown - dt);
        }
        if (cop.alerted && hasSight && dist < 390 && dist > 34 && cop.fireCooldown <= 0) {
          const baseAim = Math.atan2(this.player.y - cop.y, this.player.x - cop.x);
          const inaccuracy = (Math.random() - 0.5) * 0.28;
          const aim = baseAim + inaccuracy;
          const bulletSpeed = 460;
          const muzzleX = cop.x + Math.cos(aim) * 26;
          const muzzleY = cop.y + Math.sin(aim) * 26;
          this.bullets.push({
            id: `b_${Date.now()}_${Math.random()}`,
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(aim) * bulletSpeed,
            vy: Math.sin(aim) * bulletSpeed,
            angle: aim,
            life: 1.05,
            fromPolice: true,
            damage: 10,
            kind: 'bullet',
          });
          cop.fireCooldown = Math.max(0.72, 1.3 - this.wantedLevel * 0.14 + Math.random() * 0.35);
          soundEngine.playGunshot();
          this.spawnBurst(muzzleX, muzzleY, '#fef08a', 3, 'spark');
        }

        // Bouncy collision with player car
        if (dist < 42 && Math.hypot(this.player.vx, this.player.vy) > 150) {
          const away = Math.atan2(this.player.y - cop.y, this.player.x - cop.x);
          const playerCar = this.cars.find((c) => c.id === this.player.inCarId);
          if (playerCar) {
            playerCar.vx += Math.cos(away) * 140;
            playerCar.vy += Math.sin(away) * 140;
          }
          this.triggerImpact(cop.x, cop.y, 6, '#60a5fa');
        }
      }

      soundEngine.tickPoliceSiren(this.timeSec, anyCopClose);

      // Busted System:
      // Trigger 2-second Busted meter if cop gets within 40px on foot OR within 40px of a car that is damaged, stalled, or still accelerating.
      // Reset meter if player escapes beyond 80px.
      const playerCar = this.player.inCarId ? this.cars.find((c) => c.id === this.player.inCarId) : null;
      const carVulnerable = playerCar
        ? playerCar.hp < 65 || Math.abs(playerCar.speed) < 55 || (this.isPlayerAccelerating && Math.abs(playerCar.speed) < 235)
        : false;
      const canBust = !this.player.hiddenInShade && (!playerCar || carVulnerable);

      if (minCopDist > BUST_RESET_DISTANCE) {
        this.bustTimer = 0;
      } else if (minCopDist <= BUST_TRIGGER_DISTANCE && canBust) {
        this.bustTimer += dt;
        if (this.bustTimer >= BUSTED_DURATION_SECONDS) {
          this.triggerBustedScreen();
          return;
        }
      }

      // 20-second Wanted decay when hiding in shade or out of police range/sight
      const hidingOrEscaped = this.player.hiddenInShade || !anyCopClose;
      if (hidingOrEscaped) {
        this.wantedCooldown = Math.max(0, this.wantedCooldown - dt);
        if (this.wantedCooldown <= 0) {
          this.wantedLevel = 0;
          this.wantedHeat = 0;
          this.wantedCooldown = 0;
          this.bustTimer = 0;
          this.save.money += 25;
          soundEngine.playEscape();
          this.addFloatingText(this.player.x, this.player.y - 34, 'Escaped Police! +$25', '#4ade80');
          this.commitSave();
        } else {
          // Smoothly decay star count over the 20s escape window
          const ratio = this.wantedCooldown / WANTED_DECAY_SECONDS;
          if (this.wantedLevel === 3 && ratio < 0.66) {
            this.wantedLevel = 2;
            this.wantedHeat = 55;
          } else if (this.wantedLevel === 2 && ratio < 0.33) {
            this.wantedLevel = 1;
            this.wantedHeat = 25;
          }
        }
      } else {
        this.wantedCooldown = WANTED_DECAY_SECONDS;
      }
    } catch (err) {
      console.error('Police AI update error:', err);
    }
  }

  private triggerBustedScreen() {
    try {
      const fine = Math.min(this.save.money, Math.round(this.save.money * 0.1));
      this.save.money = Math.max(0, this.save.money - fine);
      this.lastBustFine = fine;
      this.bustedMissionFailed = Boolean(this.activeJob);
      this.activeJob = null;

      // Respawn at nearest police station
      let station = POLICE_STATIONS[0];
      let bestStationDist = Infinity;
      for (const st of POLICE_STATIONS) {
        const d = Math.hypot(st.x - this.player.x, st.y - this.player.y);
        if (d < bestStationDist) {
          bestStationDist = d;
          station = st;
        }
      }

      this.player.inCarId = null;
      this.player.x = station.x;
      this.player.y = station.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.health = Math.max(50, this.player.health);

      for (const car of this.cars) {
        if (car.isPlayerOwned) car.hp = car.maxHp;
      }

      this.wantedLevel = 0;
      this.wantedHeat = 0;
      this.wantedCooldown = 0;
      this.bustTimer = 0;
      this.bullets = [];
      for (const cop of this.police) {
        cop.alerted = false;
        cop.reverseTimer = 0;
        cop.stuckTotalTimer = 0;
        cop.stuckCheckTimer = 0;
      }

      soundEngine.stopAllContinuous();
      soundEngine.playBusted();
      this.clearInput();
      this.mode = 'BUSTED';
      this.commitSave();
    } catch (err) {
      console.error('Busted trigger error:', err);
      this.mode = 'PLAYING';
      this.wantedLevel = 0;
      this.bustTimer = 0;
    }
  }

  private stepPoliceCarMovement(cop: PoliceCar, dt: number, chasing: boolean) {
    try {
      // Stuck detection & recovery while chasing (and gentle unstick on patrol)
      if (chasing) {
        const movedFromAnchor = Math.hypot(cop.x - cop.stuckAnchor.x, cop.y - cop.stuckAnchor.y);
        if (movedFromAnchor < 5) {
          cop.stuckTotalTimer += dt;
        } else {
          cop.stuckTotalTimer = 0;
          cop.stuckAnchor = { x: cop.x, y: cop.y };
          cop.stuckCheckTimer = 0;
        }

        if (cop.reverseTimer <= 0) {
          cop.stuckCheckTimer += dt;
          if (cop.stuckCheckTimer >= 1.5) {
            cop.stuckCheckTimer = 0;
            if (movedFromAnchor < 5) {
              cop.reverseTimer = 0.85;
              cop.reverseSteerDir = cop.reverseSteerDir === 0 ? (Math.random() > 0.5 ? 1 : -1) : -cop.reverseSteerDir;
            } else {
              cop.stuckAnchor = { x: cop.x, y: cop.y };
            }
          }
        }

        if (cop.stuckTotalTimer >= 4.0) {
          const respawnTile = this.findRoadTileBehindPlayer();
          cop.x = respawnTile.x;
          cop.y = respawnTile.y;
          cop.angle = Math.atan2(this.player.y - cop.y, this.player.x - cop.x);
          cop.speed = 155;
          cop.vx = Math.cos(cop.angle) * cop.speed;
          cop.vy = Math.sin(cop.angle) * cop.speed;
          cop.stuckAnchor = { x: cop.x, y: cop.y };
          cop.stuckCheckTimer = 0;
          cop.stuckTotalTimer = 0;
          cop.reverseTimer = 0;
          this.spawnBurst(cop.x, cop.y, '#60a5fa', 6, 'spark');
          return;
        }
      } else {
        cop.stuckTotalTimer = 0;
        cop.stuckCheckTimer = 0;
        cop.stuckAnchor = { x: cop.x, y: cop.y };
      }

      if (cop.reverseTimer > 0) {
        cop.reverseTimer -= dt;
        cop.angle += cop.reverseSteerDir * 2.8 * dt;
        cop.speed = -135;
        cop.vx = Math.cos(cop.angle) * cop.speed;
        cop.vy = Math.sin(cop.angle) * cop.speed;
      } else {
        const target = chasing ? this.pickRoadChaseTarget(cop) : this.pickPatrolRoadTarget(cop);
        const rawAngle = Math.atan2(target.y - cop.y, target.x - cop.x);
        const { steerAngle, slowFactor } = this.computePoliceAvoidance(cop, rawAngle);

        let diff = steerAngle - cop.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        cop.angle += Math.max(-3.6 * dt, Math.min(3.6 * dt, diff * 5.2 * dt));

        const baseSpeed = chasing ? 235 + this.wantedLevel * 42 : 145;
        const desiredSpeed = baseSpeed * slowFactor;
        cop.speed += (desiredSpeed - cop.speed) * Math.min(1, dt * 3.2);
        cop.vx = Math.cos(cop.angle) * cop.speed;
        cop.vy = Math.sin(cop.angle) * cop.speed;
      }

      const nx = cop.x + cop.vx * dt;
      const ny = cop.y + cop.vy * dt;
      let hitWall = false;
      if (!this.collidesStatic(nx, cop.y, 20)) {
        cop.x = Math.min(OCEAN_X - 24, Math.max(28, nx));
      } else {
        hitWall = true;
        cop.speed *= 0.45;
      }
      if (!this.collidesStatic(cop.x, ny, 20)) {
        cop.y = Math.min(WORLD_H - 28, Math.max(28, ny));
      } else {
        hitWall = true;
        cop.speed *= 0.45;
      }
      if (hitWall && cop.reverseTimer <= 0) {
        cop.angle += (cop.reverseSteerDir || 1) * 1.9 * dt;
      }
    } catch (err) {
      console.error('Police steering error:', err);
    }
  }

  private pickPatrolRoadTarget(cop: PoliceCar): Vec2 {
    if (Math.hypot(cop.x - cop.patrolTarget.x, cop.y - cop.patrolTarget.y) < 58) {
      cop.patrolTarget = this.pickNextPatrolWaypoint(cop.x, cop.y);
    }
    return cop.patrolTarget;
  }

  private pickNextPatrolWaypoint(fromX: number, fromY: number): Vec2 {
    const intersections: Vec2[] = [];
    for (const rx of ROAD_V) {
      for (const ry of ROAD_H) {
        if (Math.hypot(rx - fromX, ry - fromY) > 120) {
          intersections.push({ x: rx, y: ry });
        }
      }
    }
    const clear = intersections.filter((pt) => !this.isRayBlocked(fromX, fromY, pt.x, pt.y, 18));
    const pool = clear.length > 0 ? clear : intersections;
    return pool[Math.floor(Math.random() * pool.length)] ?? { x: ROAD_V[1], y: ROAD_H[1] };
  }

  private pickRoadChaseTarget(cop: PoliceCar): Vec2 {
    const px = this.player.x;
    const py = this.player.y;
    const dist = Math.hypot(px - cop.x, py - cop.y);

    // Direct approach if clear line-of-sight and close or player is already on the road
    if (!this.isRayBlocked(cop.x, cop.y, px, py, 19) && (dist < 420 || isOnRoad(px, py))) {
      return { x: px, y: py };
    }

    // Otherwise follow road corridors/intersections to navigate cleanly around blocks & park trees
    const candidates: Vec2[] = [];
    for (const rx of ROAD_V) {
      for (const ry of ROAD_H) {
        candidates.push({ x: rx, y: ry });
      }
    }
    // Also consider projecting directly onto the closest road lane from the cop or player
    let nearestVX: number = ROAD_V[0];
    for (const rx of ROAD_V) {
      if (Math.abs(rx - cop.x) < Math.abs(nearestVX - cop.x)) nearestVX = rx;
    }
    let nearestHY: number = ROAD_H[0];
    for (const ry of ROAD_H) {
      if (Math.abs(ry - cop.y) < Math.abs(nearestHY - cop.y)) nearestHY = ry;
    }
    candidates.push({ x: nearestVX, y: cop.y }, { x: cop.x, y: nearestHY });

    let bestTarget: Vec2 = { x: px, y: py };
    let bestScore = Infinity;

    for (const pt of candidates) {
      const dFromCop = Math.hypot(pt.x - cop.x, pt.y - cop.y);
      if (dFromCop < 36) continue;
      if (this.collidesStatic(pt.x, pt.y, 20)) continue;
      const blocked = this.isRayBlocked(cop.x, cop.y, pt.x, pt.y, 18);
      if (blocked && dFromCop > 140) continue;
      const dToPlayer = Math.hypot(px - pt.x, py - pt.y);
      const score = dToPlayer + dFromCop * 0.25 + (blocked ? 300 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestTarget = pt;
      }
    }

    return bestTarget;
  }

  private computePoliceAvoidance(cop: PoliceCar, desiredAngle: number): { steerAngle: number; slowFactor: number } {
    const probes = [0, -0.45, 0.45, -0.95, 0.95];
    const probeLen = 84;
    let centerBlocked = false;
    let steerBias = 0;

    for (const offset of probes) {
      const ang = cop.angle + offset;
      const midX = cop.x + Math.cos(ang) * (probeLen * 0.5);
      const midY = cop.y + Math.sin(ang) * (probeLen * 0.5);
      const farX = cop.x + Math.cos(ang) * probeLen;
      const farY = cop.y + Math.sin(ang) * probeLen;
      const blockedMid = this.collidesStatic(midX, midY, 20);
      const blockedFar = this.collidesStatic(farX, farY, 20);
      if (blockedMid || blockedFar) {
        const weight = blockedMid ? 1.5 : 0.9;
        if (offset === 0) {
          centerBlocked = true;
        } else {
          // Push steering away from blocked side
          steerBias += (offset > 0 ? -1 : 1) * weight;
        }
      }
    }

    // Repel gently from trees, benches/umbrellas, and other vehicles
    let avoidX = 0;
    let avoidY = 0;
    for (const t of TREES) {
      const dx = cop.x - t.x;
      const dy = cop.y - t.y;
      const d = Math.hypot(dx, dy);
      const safeR = t.radius * 0.45 + 38;
      if (d > 0.1 && d < safeR) {
        const str = (safeR - d) / safeR;
        avoidX += (dx / d) * str * 1.4;
        avoidY += (dy / d) * str * 1.4;
      }
    }
    for (const prop of BEACH_PROPS) {
      if (prop.kind !== 'fountain' && prop.kind !== 'bench' && prop.kind !== 'umbrella') continue;
      const dx = cop.x - prop.x;
      const dy = cop.y - prop.y;
      const d = Math.hypot(dx, dy);
      const safeR = prop.kind === 'fountain' ? 68 : 42;
      if (d > 0.1 && d < safeR) {
        const str = (safeR - d) / safeR;
        avoidX += (dx / d) * str * 1.3;
        avoidY += (dy / d) * str * 1.3;
      }
    }
    for (const other of this.police) {
      if (other.id === cop.id) continue;
      const dx = cop.x - other.x;
      const dy = cop.y - other.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < 54) {
        const str = (54 - d) / 54;
        avoidX += (dx / d) * str;
        avoidY += (dy / d) * str;
      }
    }

    let finalX = Math.cos(desiredAngle) + avoidX;
    let finalY = Math.sin(desiredAngle) + avoidY;
    let steerAngle = Math.atan2(finalY, finalX);

    if (centerBlocked) {
      if (Math.abs(steerBias) < 0.1) {
        steerAngle += (cop.reverseSteerDir || 1) * 0.9;
      } else {
        steerAngle += Math.sign(steerBias) * 0.95;
      }
    } else if (Math.abs(steerBias) > 0.1) {
      steerAngle += Math.sign(steerBias) * 0.42;
    }

    return {
      steerAngle,
      slowFactor: centerBlocked ? 0.62 : 1,
    };
  }

  private isRayBlocked(ax: number, ay: number, bx: number, by: number, radius = 18): boolean {
    const dist = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(dist / 18));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sy = ay + (by - ay) * t;
      if (this.collidesStatic(sx, sy, radius)) return true;
    }
    return false;
  }

  private findRoadTileBehindPlayer(): Vec2 {
    const fwdX = Math.cos(this.player.angle);
    const fwdY = Math.sin(this.player.angle);
    const candidates: Vec2[] = [];

    for (const ry of ROAD_H) {
      for (let x = 160; x <= BEACH_SAND_X - 40; x += 110) {
        candidates.push({ x, y: ry });
      }
    }
    for (const rx of ROAD_V) {
      for (let y = 160; y <= WORLD_H - 160; y += 110) {
        candidates.push({ x: rx, y });
      }
    }

    let bestBehind: Vec2 | null = null;
    let bestBehindScore = Infinity;
    let bestFallback: Vec2 = { x: ROAD_V[1], y: ROAD_H[1] };
    let bestFallbackScore = Infinity;

    for (const pt of candidates) {
      if (this.collidesStatic(pt.x, pt.y, 24)) continue;
      const dx = pt.x - this.player.x;
      const dy = pt.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d < 135 || d > 520) continue;

      const dot = (dx / d) * fwdX + (dy / d) * fwdY;
      const distPenalty = Math.abs(d - 240);

      if (dot < -0.1) {
        const score = distPenalty + (dot + 1) * 80;
        if (score < bestBehindScore) {
          bestBehindScore = score;
          bestBehind = pt;
        }
      }
      if (distPenalty < bestFallbackScore) {
        bestFallbackScore = distPenalty;
        bestFallback = pt;
      }
    }

    return bestBehind ?? bestFallback;
  }

  private updateBullets(dt: number) {
    try {
      const playerCar = this.player.inCarId ? this.cars.find((c) => c.id === this.player.inCarId) : null;
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;

        if (b.kind === 'rocket' && Math.random() < dt * 35) {
          this.particles.push({
            x: b.x - Math.cos(b.angle) * 8,
            y: b.y - Math.sin(b.angle) * 8,
            vx: (Math.random() - 0.5) * 16,
            vy: (Math.random() - 0.5) * 16,
            life: 0.25,
            maxLife: 0.25,
            size: 3.5,
            color: '#cbd5e1',
            kind: 'dust',
          });
        }

        if (b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H) {
          if (b.kind === 'rocket') {
            this.triggerExplosion(b.x, b.y, b.splashRadius ?? 125, b.damage, true);
          }
          this.bullets.splice(i, 1);
          continue;
        }

        // Hit static buildings/trees/beach props
        if (this.collidesStatic(b.x, b.y, 3, false)) {
          if (b.kind === 'rocket') {
            this.triggerExplosion(b.x, b.y, b.splashRadius ?? 125, b.damage, true);
          } else {
            this.addWorldMark(b.x, b.y, 2.8, 'bullet', 0.65);
            this.spawnBurst(b.x, b.y, '#fde047', 4, 'spark');
          }
          this.bullets.splice(i, 1);
          continue;
        }

        if (b.fromPolice) {
          if (playerCar && !playerCar.exploded) {
            if (Math.hypot(b.x - playerCar.x, b.y - playerCar.y) < 25) {
              const prevHp = playerCar.hp;
              this.damageCar(playerCar, 12);
              this.damagePlayer(4, 'Caught in police crossfire!');
              this.spawnBurst(b.x, b.y, '#fbbf24', 6, 'spark');
              soundEngine.playBonk();
              if (prevHp > 0 && playerCar.hp <= 0 && !playerCar.exploded) {
                this.addFloatingText(playerCar.x, playerCar.y - 32, 'Engine Stalled!', '#f87171');
              }
              this.bullets.splice(i, 1);
              if (this.playerDyingTimer > 0) return;
              continue;
            }
          } else if (Math.hypot(b.x - this.player.x, b.y - this.player.y) < 15) {
            this.spawnBurst(b.x, b.y, '#fde047', 6, 'spark');
            soundEngine.playBonk();
            this.bullets.splice(i, 1);
            this.damagePlayer(b.damage, 'Taken out in a police shootout!');
            if (this.playerDyingTimer > 0) return;
            continue;
          }
          continue;
        }

        // Player projectile hits destructibles (bins/fences)
        let consumed = false;
        for (const prop of this.destructibles) {
          if (prop.broken) continue;
          const hitR = prop.kind === 'fence' ? 18 : 14;
          if (Math.hypot(b.x - prop.x, b.y - prop.y) < hitR) {
            if (b.kind === 'rocket') {
              this.triggerExplosion(b.x, b.y, b.splashRadius ?? 125, b.damage, true);
            } else {
              this.damageProp(prop, b.damage);
            }
            this.bullets.splice(i, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        // Player projectile hits traffic cones
        for (const cone of this.cones) {
          if (Math.hypot(b.x - cone.x, b.y - cone.y) < 14) {
            if (b.kind === 'rocket') {
              this.triggerExplosion(b.x, b.y, b.splashRadius ?? 125, b.damage, true);
            } else {
              cone.vx = Math.cos(b.angle) * 220;
              cone.vy = Math.sin(b.angle) * 220;
              cone.spinVel = 15;
              cone.knocked = true;
              cone.resetTimer = 14;
              soundEngine.playPropBreak();
              this.spawnBurst(cone.x, cone.y, '#fb923c', 5, 'spark');
            }
            this.bullets.splice(i, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        // Player projectile hits pedestrians
        for (const ped of this.pedestrians) {
          if (ped.state === 'dying' || ped.state === 'dead') continue;
          if (Math.hypot(b.x - ped.x, b.y - ped.y) < 16) {
            if (b.kind === 'rocket') {
              this.triggerExplosion(b.x, b.y, b.splashRadius ?? 125, b.damage, true);
            } else {
              this.damagePedestrian(ped, b.damage, b.angle, 190);
              this.addCrimeHeat(22, 'Street Mayhem!');
            }
            this.bullets.splice(i, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        // Player projectile hits police cruisers
        for (const cop of this.police) {
          if (cop.exploded) continue;
          if (Math.hypot(b.x - cop.x, b.y - cop.y) < 26) {
            if (b.kind === 'rocket') {
              this.triggerExplosion(b.x, b.y, b.splashRadius ?? 125, b.damage, true);
            } else {
              this.damagePoliceCar(cop, b.damage, b.angle);
            }
            this.addCrimeHeat(28, 'Attacked Police!');
            this.bullets.splice(i, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        // Player projectile hits parked/other cars
        for (const car of this.cars) {
          if (car.exploded || car.id === this.player.inCarId) continue;
          if (Math.hypot(b.x - car.x, b.y - car.y) < 25) {
            if (b.kind === 'rocket') {
              this.triggerExplosion(b.x, b.y, b.splashRadius ?? 125, b.damage, true);
            } else {
              this.damageCar(car, b.damage);
              this.spawnBurst(b.x, b.y, '#fbbf24', 5, 'spark');
              soundEngine.playBonk();
            }
            this.bullets.splice(i, 1);
            consumed = true;
            break;
          }
        }
      }
    } catch (err) {
      console.error('Bullet update error:', err);
    }
  }

  private spawnPoliceCar(alerted = true) {
    // Spawn on a road far enough away from the player
    const candidates: Vec2[] = [
      { x: 680, y: 760 },
      { x: 240, y: 1280 },
      { x: 1480, y: 220 },
      { x: 860, y: 1280 },
    ];
    let best = candidates[0];
    let bestDist = 0;
    for (const c of candidates) {
      const d = Math.hypot(c.x - this.player.x, c.y - this.player.y);
      if (d > bestDist && d > 320) {
        bestDist = d;
        best = c;
      }
    }
    this.police.push({
      id: `cop_${Date.now()}_${Math.random()}`,
      x: best.x,
      y: best.y,
      vx: 0,
      vy: 0,
      angle: 0,
      speed: 130,
      sirenPhase: Math.random() * 4,
      alerted,
      hp: 120,
      maxHp: 120,
      exploded: false,
      spinTimer: 0,
      patrolTarget: { x: 860, y: 760 },
      stuckAnchor: { x: best.x, y: best.y },
      stuckCheckTimer: 0,
      stuckTotalTimer: 0,
      reverseTimer: 0,
      reverseSteerDir: Math.random() > 0.5 ? 1 : -1,
      fireCooldown: 0.9,
    });
  }

  private updateActiveJob(dt: number) {
    if (!this.activeJob) return;
    this.activeJob.timeLeft -= dt;
    if (this.activeJob.timeLeft <= 0) {
      this.addFloatingText(this.player.x, this.player.y - 32, 'Mission Timed Out!', '#f87171');
      this.activeJob = null;
      soundEngine.playBonk();
      return;
    }

    const target = this.activeJob.phase === 'pickup' ? this.activeJob.pickup : this.activeJob.dropoff;
    const d = Math.hypot(this.player.x - target.x, this.player.y - target.y);
    if (d < 52) {
      if (this.activeJob.phase === 'pickup') {
        this.activeJob.phase = 'dropoff';
        soundEngine.playPickup();
        this.spawnBurst(target.x, target.y, '#facc15', 12, 'star');
        this.addFloatingText(target.x, target.y - 24, `Go to ${this.activeJob.dropoffLabel}!`, '#facc15');
      } else {
        const timeBonus = Math.round(this.activeJob.timeLeft * 0.6);
        const total = this.activeJob.reward + timeBonus;
        this.save.money += total;
        this.save.jobsCompleted += 1;
        soundEngine.playCash();
        this.spawnBurst(target.x, target.y, '#4ade80', 18, 'star');
        this.addFloatingText(target.x, target.y - 28, `+$${total} Earned!`, '#4ade80');
        this.activeJob = null;
        this.commitSave();
      }
    }
  }

  private updateRandomEvent(dt: number) {
    if (!this.randomEvent) {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0) {
        this.spawnRandomEvent();
      }
      return;
    }

    const ev = this.randomEvent;
    ev.timeLeft -= dt;
    if (ev.timeLeft <= 0) {
      this.addFloatingText(
        this.player.x,
        this.player.y - 32,
        ev.type === 'sale' ? 'Flash Sale Ended' : `${ev.title} Ended`,
        '#94a3b8',
      );
      this.randomEvent = null;
      this.nextEventTimer = 26 + Math.random() * 12;
      return;
    }

    if (ev.type === 'race') {
      const dist = Math.hypot(this.player.x - ev.target.x, this.player.y - ev.target.y);
      if (ev.phase === 'ready') {
        if (dist < 58) {
          ev.phase = 'active';
          ev.timeLeft = 36;
          ev.maxTime = 36;
          ev.checkpointIndex = 0;
          ev.target = ev.checkpoints![0];
          ev.subtitle = 'Hit Checkpoint 1/3!';
          soundEngine.playJobStart();
          this.spawnBurst(this.player.x, this.player.y, '#06b6d4', 14, 'star');
          this.addFloatingText(this.player.x, this.player.y - 34, 'RACE GO!', '#06b6d4');
        }
      } else {
        // Rival racer drives along checkpoints
        if (ev.rival && ev.checkpoints) {
          const rTarget = ev.checkpoints[Math.min(ev.rival.checkpointIndex, ev.checkpoints.length - 1)];
          const rDist = Math.hypot(rTarget.x - ev.rival.x, rTarget.y - ev.rival.y);
          if (rDist < 42 && ev.rival.checkpointIndex < ev.checkpoints.length - 1) {
            ev.rival.checkpointIndex += 1;
          }
          const ang = Math.atan2(rTarget.y - ev.rival.y, rTarget.x - ev.rival.x);
          ev.rival.angle = ang;
          ev.rival.x += Math.cos(ang) * ev.rival.speed * dt;
          ev.rival.y += Math.sin(ang) * ev.rival.speed * dt;
        }

        if (dist < 62 && ev.checkpoints) {
          const nextIdx = (ev.checkpointIndex ?? 0) + 1;
          if (nextIdx >= ev.checkpoints.length) {
            const beatRival =
              !ev.rival || ev.rival.checkpointIndex < ev.checkpoints.length - 1 ||
              Math.hypot(ev.rival.x - ev.target.x, ev.rival.y - ev.target.y) > 45;
            const total = ev.reward + (beatRival ? 40 : 0);
            this.save.money += total;
            soundEngine.playCash();
            this.spawnBurst(this.player.x, this.player.y, '#06b6d4', 20, 'star');
            this.addFloatingText(
              this.player.x,
              this.player.y - 34,
              beatRival ? `1st Place! +$${total}` : `Finished! +$${total}`,
              '#4ade80',
            );
            this.randomEvent = null;
            this.nextEventTimer = 28 + Math.random() * 12;
            this.commitSave();
          } else {
            ev.checkpointIndex = nextIdx;
            ev.target = ev.checkpoints[nextIdx];
            ev.subtitle =
              nextIdx === ev.checkpoints.length - 1
                ? 'Sprint to the Finish!'
                : `Hit Checkpoint ${nextIdx + 1}/${ev.checkpoints.length}!`;
            soundEngine.playPickup();
            this.spawnBurst(this.player.x, this.player.y, '#facc15', 10, 'star');
          }
        }
      }
    } else if (ev.type === 'wallet') {
      const dist = Math.hypot(this.player.x - ev.target.x, this.player.y - ev.target.y);
      if (ev.phase === 'ready' && dist < 48) {
        ev.phase = 'active';
        ev.target = ev.ownerPos!;
        ev.subtitle = `Return to ${ev.ownerLabel}`;
        soundEngine.playPickup();
        this.spawnBurst(this.player.x, this.player.y, '#facc15', 12, 'star');
        this.addFloatingText(this.player.x, this.player.y - 30, `Return to ${ev.ownerLabel}!`, '#facc15');
      } else if (ev.phase === 'active' && dist < 54) {
        this.save.money += ev.reward;
        this.player.health = Math.min(this.player.maxHealth, this.player.health + 15);
        this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + 20);
        soundEngine.playCash();
        this.spawnBurst(this.player.x, this.player.y, '#4ade80', 16, 'star');
        this.addFloatingText(this.player.x, this.player.y - 32, `Wallet Returned! +$${ev.reward}`, '#4ade80');
        this.randomEvent = null;
        this.nextEventTimer = 26 + Math.random() * 12;
        this.commitSave();
      }
    }
  }

  private spawnRandomEvent() {
    const types: RandomEventType[] = ['race', 'wallet', 'sale'];
    const pool = types.filter((t) => t !== this.lastEventType);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? 'race';
    this.lastEventType = chosen;

    if (chosen === 'race') {
      const start: Vec2 = { x: 240, y: 760 };
      const checkpoints: Vec2[] = [
        { x: 860, y: 760 },
        { x: 1480, y: 760 },
        { x: 1480, y: 220 },
      ];
      this.randomEvent = {
        type: 'race',
        title: 'Street Race',
        subtitle: 'Drive to Race Start!',
        phase: 'ready',
        timeLeft: 42,
        maxTime: 42,
        reward: 150,
        target: start,
        checkpoints,
        checkpointIndex: 0,
        rival: {
          x: start.x - 24,
          y: start.y + 22,
          angle: 0,
          speed: 315,
          checkpointIndex: 0,
        },
      };
      soundEngine.playWantedUp();
      this.addFloatingText(this.player.x, this.player.y - 34, 'Street Race Open!', '#06b6d4');
    } else if (chosen === 'wallet') {
      const walletSpots: Vec2[] = [
        { x: 1170, y: 425 },
        { x: 1945, y: 760 },
        { x: 740, y: 1215 },
        { x: 520, y: 270 },
      ];
      const walletPos = walletSpots[Math.floor(Math.random() * walletSpots.length)];
      const owners = DELIVERY_SPOTS.filter((s) => Math.hypot(s.x - walletPos.x, s.y - walletPos.y) > 520);
      const owner = owners[Math.floor(Math.random() * owners.length)] ?? DELIVERY_SPOTS[0];
      this.randomEvent = {
        type: 'wallet',
        title: 'Lost Wallet',
        subtitle: 'Pick up the dropped wallet!',
        phase: 'ready',
        timeLeft: 48,
        maxTime: 48,
        reward: 90,
        target: walletPos,
        ownerPos: { x: owner.x, y: owner.y },
        ownerLabel: owner.label,
      };
      soundEngine.playPickup();
      this.addFloatingText(this.player.x, this.player.y - 34, 'Lost Wallet Nearby!', '#facc15');
    } else {
      this.randomEvent = {
        type: 'sale',
        title: 'Shop Flash Sale',
        subtitle: '40% Off at Hustle Mart!',
        phase: 'active',
        timeLeft: 38,
        maxTime: 38,
        reward: 0,
        target: SHOP_PAD,
      };
      soundEngine.playUpgrade();
      this.addFloatingText(this.player.x, this.player.y - 34, '40% OFF Flash Sale!', '#4ade80');
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateCamera(dt: number) {
    const leadX = this.player.x + this.player.vx * 0.22;
    const leadY = this.player.y + this.player.vy * 0.22;
    this.cameraX += (leadX - this.cameraX) * Math.min(1, dt * 7);
    this.cameraY += (leadY - this.cameraY) * Math.min(1, dt * 7);
    this.cameraX = Math.min(WORLD_W - 220, Math.max(220, this.cameraX));
    this.cameraY = Math.min(WORLD_H - 180, Math.max(180, this.cameraY));

    if (this.shakeMag > 0.2) {
      this.shakeX = (Math.random() - 0.5) * this.shakeMag * 2;
      this.shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
      this.shakeMag *= Math.pow(0.015, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private triggerImpact(x: number, y: number, shake: number, color: string) {
    this.shakeMag = Math.max(this.shakeMag, shake);
    this.hitstopTimer = 0.035;
    soundEngine.playBonk();
    this.spawnBurst(x, y, color, 10, 'spark');
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: Particle['kind']) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 130;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 3 + Math.random() * 3.5,
        color,
        kind,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({ x, y, text, color, life: 1.5, maxLife: 1.5 });
  }

  private collidesStatic(x: number, y: number, r: number, includeProps = true): boolean {
    try {
      for (const b of BUILDINGS) {
        const cx = Math.max(b.x, Math.min(x, b.x + b.w));
        const cy = Math.max(b.y, Math.min(y, b.y + b.h));
        if (Math.hypot(x - cx, y - cy) < r) return true;
      }
      for (const t of TREES) {
        const trunkR = Math.max(12, t.radius * 0.45);
        if (Math.hypot(x - t.x, y - t.y) < r + trunkR) return true;
      }
      for (const prop of BEACH_PROPS) {
        if (prop.kind === 'fountain') {
          if (Math.hypot(x - prop.x, y - prop.y) < r + 32) return true;
        } else if (prop.kind === 'bench') {
          if (Math.hypot(x - prop.x, y - prop.y) < r + 14) return true;
        } else if (prop.kind === 'umbrella') {
          if (Math.hypot(x - prop.x, y - prop.y) < r + 11) return true;
        }
      }
      if (includeProps) {
        for (const prop of this.destructibles) {
          if (prop.broken) continue;
          const pr = prop.kind === 'fence' ? 14 : 10;
          if (Math.hypot(x - prop.x, y - prop.y) < r + pr) return true;
        }
      }
    } catch (err) {
      console.error('Static collision error:', err);
    }
    return false;
  }

  private findNearestCar(maxDist: number): Car | null {
    let best: Car | null = null;
    let bestD = maxDist;
    for (const car of this.cars) {
      if (car.exploded) continue;
      const d = Math.hypot(car.x - this.player.x, car.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = car;
      }
    }
    return best;
  }

  private getNearJobPad(): JobPad | null {
    for (const pad of JOB_PADS) {
      if (Math.hypot(this.player.x - pad.x, this.player.y - pad.y) < 62) {
        return pad;
      }
    }
    return null;
  }

  public findNearestPedestrian(maxDist: number): Pedestrian | null {
    let best: Pedestrian | null = null;
    let bestD = maxDist;
    for (const ped of this.pedestrians) {
      if (ped.state === 'dying' || ped.state === 'dead') continue;
      const d = Math.hypot(ped.x - this.player.x, ped.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = ped;
      }
    }
    return best;
  }

  public getNearPedestrianContext(): {
    pedId: string;
    zone: Pedestrian['zone'];
    timeLabel: string;
    money: number;
    inCar: boolean;
    wantedLevel: number;
  } | null {
    if (this.mode !== 'PLAYING' || this.playerDyingTimer > 0) return null;
    const ped = this.findNearestPedestrian(95);
    if (!ped) return null;
    return {
      pedId: ped.id,
      zone: ped.zone,
      timeLabel: getTimeLabel(this.timeOfDay),
      money: this.save.money,
      inCar: Boolean(this.player.inCarId),
      wantedLevel: this.wantedLevel,
    };
  }

  public setPedestrianSpeech(
    pedId: string,
    text: string,
    options?: { loading?: boolean; isError?: boolean; duration?: number },
  ) {
    this.npcBubble = {
      pedId,
      text,
      loading: options?.loading,
      isError: options?.isError,
      timer: options?.duration ?? 6.5,
    };
  }

  public clearPedestrianSpeech() {
    this.npcBubble = null;
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    renderWorld(ctx, w, h, {
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      timeSec: this.timeSec,
      timeOfDay: this.timeOfDay,
      apartmentTier: this.save.apartmentTier,
      carTier: this.save.carTier,
      outfitColor: this.save.outfitColor,
      capColor: this.save.capColor,
      player: this.player,
      cars: this.cars,
      police: this.police,
      pedestrians: this.pedestrians,
      cones: this.cones,
      destructibles: this.destructibles,
      weaponPickups: this.weaponPickups,
      worldMarks: this.worldMarks,
      shockwaves: this.shockwaves,
      skids: this.skids,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      activeJob: this.activeJob,
      randomEvent: this.randomEvent,
      wantedLevel: this.wantedLevel,
      npcBubble: this.npcBubble,
      bullets: this.bullets,
      activeWeapon: this.activeWeapon,
      punchFlashTimer: this.punchFlashTimer,
      playerDyingTimer: this.playerDyingTimer,
    });
  }

  public getHudSnapshot(): HudSnapshot {
    const nearCar = !this.player.inCarId && this.findNearestCar(64) !== null;
    const nearShop =
      !this.player.inCarId &&
      Math.hypot(this.player.x - SHOP_PAD.x, this.player.y - SHOP_PAD.y) < 62;
    const nearJob = !this.player.inCarId && !this.activeJob ? this.getNearJobPad() : null;
    const nearPed = this.mode === 'PLAYING' && this.findNearestPedestrian(95) !== null;
    const speedPx = Math.hypot(this.player.vx, this.player.vy);
    const playerCar = this.player.inCarId ? this.cars.find((c) => c.id === this.player.inCarId) : null;
    const ownedCar = this.cars.find((c) => c.isPlayerOwned) ?? playerCar;
    const activeCarHp = playerCar ? Math.round(playerCar.hp) : ownedCar ? Math.round(ownedCar.hp) : 100;

    return {
      mode: this.mode,
      money: this.save.money,
      bestScore: Math.max(this.save.bestScore, this.computeCurrentScore()),
      health: Math.round(this.player.health),
      maxHealth: this.player.maxHealth,
      energy: Math.round(this.player.energy),
      maxEnergy: this.player.maxEnergy,
      hunger: Math.round(this.player.hunger),
      maxHunger: this.player.maxHunger,
      wantedLevel: this.wantedLevel,
      wantedProgress: this.wantedLevel > 0 ? Math.max(0, Math.min(1, this.wantedCooldown / WANTED_DECAY_SECONDS)) : 0,
      bustProgress: Math.max(0, Math.min(1, this.bustTimer / BUSTED_DURATION_SECONDS)),
      inCar: Boolean(this.player.inCarId),
      carHp: activeCarHp,
      carDamaged: this.cars.some((c) => c.hp < c.maxHp || c.exploded),
      speedMph: this.player.inCarId ? Math.round(speedPx / 6.5) : 0,
      carTier: this.save.carTier,
      apartmentTier: this.save.apartmentTier,
      jobsCompleted: this.save.jobsCompleted,
      dayCount: this.save.dayCount,
      timeOfDay: this.timeOfDay,
      timeLabel: getTimeLabel(this.timeOfDay),
      activeJob: this.activeJob ? { ...this.activeJob } : null,
      randomEvent: this.randomEvent ? { ...this.randomEvent } : null,
      nearCarPrompt: nearCar,
      nearShopPrompt: nearShop,
      nearJobPrompt: nearJob,
      nearPedestrianPrompt: nearPed,
      hiddenInShade: this.player.hiddenInShade,
      gameOverReason: this.gameOverReason || this.wastedReason,
      lastBustFine: this.lastBustFine,
      bustedMissionFailed: this.bustedMissionFailed,
      lastWastedPenalty: this.lastWastedPenalty,
      activeWeapon: this.activeWeapon,
      weapons: this.getWeaponSlots(),
      outfitColor: this.save.outfitColor,
      capColor: this.save.capColor,
      carColor: this.save.carColor,
    };
  }
}
