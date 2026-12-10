import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CarFront,
  Crosshair,
  Flag,
  HeartPulse,
  MessageCircle,
  Palette,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShoppingBag,
  Star,
  Sun,
  Moon,
  Sunset,
  Tag,
  Trophy,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CustomizeModal } from './components/CustomizeModal.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LeaderboardModal } from './components/LeaderboardModal.tsx';
import { ShopModal } from './components/ShopModal.tsx';
import { TouchJoystick } from './components/TouchJoystick.tsx';
import { WeaponWheel } from './components/WeaponWheel.tsx';
import { RADIO_STATIONS, soundEngine } from './game/audio.ts';
import { HustleEngine } from './game/engine.ts';
import { renderMinimap } from './game/minimap.ts';
import type { HudSnapshot, JobType, SaveData } from './game/types.ts';
import {
  auth,
  fetchLeaderboard,
  loadCloudProgress,
  logOut,
  saveCloudProgress,
  signInWithGoogle,
  type LeaderboardRecord,
} from './lib/firebase.ts';

function HustleCityGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<HustleEngine | null>(null);

  const [shopOpen, setShopOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [radioStation, setRadioStation] = useState(() => soundEngine.getRadioStation());
  const [npcChat, setNpcChat] = useState<{
    text: string;
    loading: boolean;
    error: string | null;
    timeLabel: string;
    money: number;
  } | null>(null);
  const npcAbortRef = useRef<AbortController | null>(null);
  const npcClearTimerRef = useRef<number | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);

  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const syncSaveToCloud = useCallback(async (save: SaveData) => {
    const current = userRef.current;
    if (!current || !current.emailVerified) return;
    try {
      await saveCloudProgress({
        uid: current.uid,
        displayName: current.displayName || 'Hustle Player',
        money: save.money,
        bestScore: save.bestScore,
        carTier: save.carTier,
        apartmentTier: save.apartmentTier,
        jobsCompleted: save.jobsCompleted,
        dayCount: save.dayCount,
      });
    } catch {
      // Cloud sync errors are logged inside handleFirestoreError without crashing gameplay
    }
  }, []);

  if (!engineRef.current) {
    engineRef.current = new HustleEngine(
      (save) => {
        void syncSaveToCloud(save);
      },
      () => {
        setShopOpen(true);
      },
    );
  }

  const [hud, setHud] = useState<HudSnapshot>(() => engineRef.current!.getHudSnapshot());

  const triggerNpcChat = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const ctx = engine.getNearPedestrianContext();
    if (!ctx) return;

    soundEngine.unlock();
    soundEngine.playClick();

    if (npcAbortRef.current) {
      npcAbortRef.current.abort();
    }
    if (npcClearTimerRef.current !== null) {
      window.clearTimeout(npcClearTimerRef.current);
      npcClearTimerRef.current = null;
    }

    const controller = new AbortController();
    npcAbortRef.current = controller;

    engine.setPedestrianSpeech(ctx.pedId, '...', { loading: true, duration: 10 });
    setNpcChat({
      text: 'Thinking of a comeback...',
      loading: true,
      error: null,
      timeLabel: ctx.timeLabel,
      money: ctx.money,
    });

    try {
      const res = await fetch('/api/npc-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timeLabel: ctx.timeLabel,
          money: ctx.money,
          zone: ctx.zone,
          inCar: ctx.inCar,
          wantedLevel: ctx.wantedLevel,
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        const errMsg = data.error || 'NPC could not reply right now.';
        engine.setPedestrianSpeech(ctx.pedId, errMsg, { isError: true, duration: 5.5 });
        setNpcChat({
          text: '',
          loading: false,
          error: errMsg,
          timeLabel: ctx.timeLabel,
          money: ctx.money,
        });
      } else {
        engine.setPedestrianSpeech(ctx.pedId, data.reply, { duration: 7 });
        setNpcChat({
          text: data.reply,
          loading: false,
          error: null,
          timeLabel: ctx.timeLabel,
          money: ctx.money,
        });
      }

      npcClearTimerRef.current = window.setTimeout(() => {
        setNpcChat(null);
      }, 7200);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const errMsg = 'Could not reach the NPC chat service.';
      engine.setPedestrianSpeech(ctx.pedId, errMsg, { isError: true, duration: 5 });
      setNpcChat({
        text: '',
        loading: false,
        error: errMsg,
        timeLabel: ctx.timeLabel,
        money: ctx.money,
      });
    }
  }, []);

  useEffect(() => {
    setMuted(engineRef.current!.save.muted);
    return () => {
      npcAbortRef.current?.abort();
      if (npcClearTimerRef.current !== null) {
        window.clearTimeout(npcClearTimerRef.current);
      }
    };
  }, []);

  // Auth listener & cloud save hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && engineRef.current) {
        try {
          const cloud = await loadCloudProgress(nextUser.uid);
          if (cloud) {
            engineRef.current.applyCloudSave(cloud);
            setHud(engineRef.current.getHudSnapshot());
          } else {
            await syncSaveToCloud(engineRef.current.save);
          }
        } catch {
          // Local save remains active if offline
        }
      }
    });
    return unsub;
  }, [syncSaveToCloud]);

  const loadLeaderboardData = useCallback(async () => {
    setLbLoading(true);
    setLbError(null);
    try {
      const rows = await fetchLeaderboard();
      setLeaderboard(rows);
    } catch {
      setLbError('Unable to load cloud leaderboard right now.');
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    if (cloudOpen) {
      void loadLeaderboardData();
    }
  }, [cloudOpen, loadLeaderboardData]);

  // Isolated 60fps simulation & canvas render loop
  useEffect(() => {
    const engine = engineRef.current!;
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      engine.step(rawDt);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          engine.render(ctx, window.innerWidth, window.innerHeight);
        }
      }

      const mini = minimapRef.current;
      if (mini && engine.mode !== 'TITLE_MENU') {
        const mctx = mini.getContext('2d');
        if (mctx) {
          renderMinimap(
            mctx,
            mini.width,
            mini.height,
            engine.player,
            engine.cars,
            engine.police,
            engine.activeJob,
            engine.randomEvent,
            engine.weaponPickups,
          );
        }
      }

      hudTimer += Math.min(rawDt, 0.05);
      if (hudTimer >= 0.085) {
        hudTimer = 0;
        setHud(engine.getHudSnapshot());
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      soundEngine.stopAllContinuous();
    };
  }, []);

  // Keyboard & Blur handlers
  useEffect(() => {
    const engine = engineRef.current!;

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (code === 'Escape') {
        if (wheelOpen) {
          setWheelOpen(false);
          return;
        }
        if (customOpen) {
          setCustomOpen(false);
          return;
        }
        if (shopOpen) {
          setShopOpen(false);
          return;
        }
        if (cloudOpen) {
          setCloudOpen(false);
          return;
        }
        engine.togglePause();
        setHud(engine.getHudSnapshot());
        return;
      }

      if (code === 'Tab' && engine.mode === 'PLAYING' && !shopOpen && !cloudOpen && !customOpen) {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playClick();
        setWheelOpen((prev) => !prev);
        return;
      }

      if (shopOpen || cloudOpen || customOpen || wheelOpen) return;

      if (engine.mode === 'TITLE_MENU' && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        engine.startNewOrResume();
        setHud(engine.getHudSnapshot());
        return;
      }

      if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = true;
      if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = true;
      if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = true;

      if (!e.repeat) {
        if (code === 'KeyE') {
          engine.triggerInteract();
          setHud(engine.getHudSnapshot());
        } else if (code === 'KeyF') {
          engine.triggerPunch();
          setHud(engine.getHudSnapshot());
        } else if (code === 'KeyJ') {
          engine.isFiring = true;
          engine.fireWeapon(false);
          setHud(engine.getHudSnapshot());
        } else if (code === 'Digit1') {
          engine.selectWeapon('fists');
          setHud(engine.getHudSnapshot());
        } else if (code === 'Digit2') {
          engine.selectWeapon('handgun');
          setHud(engine.getHudSnapshot());
        } else if (code === 'Digit3') {
          engine.selectWeapon('uzi');
          setHud(engine.getHudSnapshot());
        } else if (code === 'Digit4') {
          engine.selectWeapon('bazooka');
          setHud(engine.getHudSnapshot());
        } else if (code === 'KeyT') {
          void triggerNpcChat();
        } else if (code === 'Space' || code === 'KeyH') {
          e.preventDefault();
          engine.triggerHonk();
        } else if (code === 'KeyP') {
          engine.togglePause();
          setHud(engine.getHudSnapshot());
        } else if (code === 'KeyM') {
          soundEngine.unlock();
          const next = !engine.save.muted;
          engine.setMuted(next);
          setMuted(next);
        } else if (code === 'KeyR') {
          soundEngine.unlock();
          const nextStation = soundEngine.cycleRadioStation();
          setRadioStation(nextStation);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') engine.input.up = false;
      if (code === 'KeyS' || code === 'ArrowDown') engine.input.down = false;
      if (code === 'KeyA' || code === 'ArrowLeft') engine.input.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') engine.input.right = false;
      if (code === 'KeyJ') engine.isFiring = false;
    };

    const onBlur = () => {
      engine.clearInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [shopOpen, cloudOpen, customOpen, wheelOpen, triggerNpcChat]);

  const handleToggleMute = () => {
    soundEngine.unlock();
    const engine = engineRef.current!;
    const next = !muted;
    engine.setMuted(next);
    setMuted(next);
    if (!next) soundEngine.playClick();
  };

  const handleCycleRadio = () => {
    soundEngine.unlock();
    const nextStation = soundEngine.cycleRadioStation();
    setRadioStation(nextStation);
  };

  const handleStart = () => {
    engineRef.current!.startNewOrResume();
    setHud(engineRef.current!.getHudSnapshot());
  };

  const handlePause = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    engineRef.current!.togglePause();
    setHud(engineRef.current!.getHudSnapshot());
  };

  const handleContinueFromBusted = () => {
    engineRef.current!.continueFromBusted();
    setHud(engineRef.current!.getHudSnapshot());
  };

  const handleContinueFromWasted = () => {
    engineRef.current!.continueFromWasted();
    setHud(engineRef.current!.getHudSnapshot());
  };

  const handleRestart = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    setShopOpen(false);
    setCustomOpen(false);
    setWheelOpen(false);
    setNpcChat(null);
    engineRef.current!.clearPedestrianSpeech();
    engineRef.current!.restartRun(false);
    setHud(engineRef.current!.getHudSnapshot());
  };

  const handleStartJob = (type: JobType) => {
    soundEngine.unlock();
    engineRef.current!.startJob(type);
    setHud(engineRef.current!.getHudSnapshot());
  };

  const TimeIcon =
    hud.timeLabel === 'Night' ? Moon : hud.timeLabel === 'Sunset' ? Sunset : Sun;

  const activeSlot = hud.weapons.find((w) => w.id === hud.activeWeapon) ?? hud.weapons[0];
  const hasActiveAmmo = !activeSlot || activeSlot.ammo < 0 || activeSlot.ammo > 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Isolated Full-Viewport Game Canvas */}
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${
          hud.mode === 'PLAYING' && !hud.inCar && hud.activeWeapon !== 'fists'
            ? 'cursor-crosshair'
            : ''
        }`}
        onPointerDown={(e) => {
          if (e.button !== 0 || e.pointerType === 'touch') return;
          const engine = engineRef.current!;
          if (engine.mode !== 'PLAYING' || shopOpen || cloudOpen || customOpen || wheelOpen) return;
          soundEngine.unlock();
          const pt = engine.screenToWorld(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
          engine.setAimWorld(pt.x, pt.y);
          engine.isFiring = true;
          engine.fireWeapon(true);
          setHud(engine.getHudSnapshot());
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch') return;
          const engine = engineRef.current!;
          if (engine.mode !== 'PLAYING') return;
          const pt = engine.screenToWorld(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
          engine.setAimWorld(pt.x, pt.y);
        }}
        onPointerUp={() => {
          engineRef.current!.isFiring = false;
        }}
        onPointerCancel={() => {
          engineRef.current!.isFiring = false;
        }}
      />

      {/* TITLE SCREEN OVERLAY */}
      {hud.mode === 'TITLE_MENU' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/30 p-6 text-center">
          <div className="max-w-lg w-full flex flex-col items-center">
            {/* Bespoke SVG Title Lockup */}
            <svg
              viewBox="0 0 420 120"
              className="w-72 sm:w-96 h-auto mb-3 drop-shadow-xl"
              role="img"
              aria-label="Hustle City"
            >
              <rect x="14" y="14" width="392" height="90" rx="22" fill="#0f172a" stroke="#facc15" strokeWidth="6" />
              <rect x="24" y="22" width="372" height="74" rx="16" fill="#1e293b" />
              <text
                x="210"
                y="70"
                textAnchor="middle"
                fill="#facc15"
                stroke="#0f172a"
                strokeWidth="5"
                paintOrder="stroke"
                style={{ fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '46px', letterSpacing: '2px' }}
              >
                HUSTLE CITY
              </text>
              <circle cx="48" cy="59" r="9" fill="#ef4444" />
              <circle cx="372" cy="59" r="9" fill="#38bdf8" />
            </svg>

            <p className="text-sm sm:text-base text-slate-100 font-medium max-w-md mb-6">
              Drive the streets, run deliveries and taxi fares, upgrade your ride and apartment, and outsmart the police.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 mb-6">
              <button
                type="button"
                onClick={handleStart}
                className="px-8 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-lg border-2 border-slate-950 shadow-xl transition-transform active:scale-95 cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Start Game</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  setCustomOpen(true);
                }}
                className="px-4 py-3.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800 text-amber-300 font-bold text-sm border border-slate-700 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <Palette className="w-4 h-4" />
                <span>Style</span>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                className="px-4 py-3.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800 text-white font-bold text-sm border border-slate-700 transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Muted' : 'Sound On'}</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 font-medium">
              WASD Move · E Car/Shop · F Punch · Click/J Fire · 1–4 / Tab Weapons · T Chat NPC · R Radio
            </p>
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {hud.mode !== 'TITLE_MENU' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4">
          {/* Top Bar: Left Stats & Right Mini-Map + Controls */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left Status Cluster */}
            <div className="flex flex-col gap-1.5 max-w-[230px] sm:max-w-[280px]">
              <div className="bg-slate-900/90 border-2 border-slate-800 rounded-xl px-3 py-2 text-white shadow-lg">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-num text-lg sm:text-xl font-extrabold text-emerald-400">
                    ${hud.money}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-slate-300 font-semibold">
                    <TimeIcon className="w-3.5 h-3.5 text-amber-300" />
                    <span>Day {hud.dayCount} · {hud.timeLabel}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-0.5">
                  <span>Best <span className="font-mono-num text-amber-300 font-bold">${hud.bestScore}</span></span>
                  <span>Jobs <span className="font-mono-num text-slate-200 font-bold">{hud.jobsCompleted}</span></span>
                </div>

                {/* Life Bars with explicit text + numbers */}
                <div className="mt-2 space-y-1.5">
                  <MeterRow label="HP" value={hud.health} max={hud.maxHealth} barColor="bg-rose-500" />
                  <MeterRow label="EN" value={hud.energy} max={hud.maxEnergy} barColor="bg-sky-400" />
                  <MeterRow label="FOOD" value={hud.hunger} max={hud.maxHunger} barColor="bg-amber-400" />
                </div>
              </div>

              {/* Compact Weapon Selector & Ammo Counter */}
              <div className="pointer-events-auto bg-slate-900/92 border-2 border-slate-800 rounded-xl p-1.5 text-white shadow-lg">
                <div className="flex items-center justify-between gap-1.5 px-1 pb-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-200 whitespace-nowrap">
                    <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{activeSlot?.name ?? 'Fists'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono-num text-xs font-extrabold whitespace-nowrap ${
                        activeSlot && activeSlot.ammo === 0 ? 'text-rose-400' : 'text-amber-300'
                      }`}
                    >
                      {activeSlot && activeSlot.ammo < 0
                        ? '∞'
                        : `${activeSlot?.ammo ?? 0} AMMO`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        soundEngine.playClick();
                        setWheelOpen(true);
                      }}
                      className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-sky-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Wheel
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {hud.weapons.map((slot) => {
                    const isActive = hud.activeWeapon === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          engineRef.current!.selectWeapon(slot.id);
                          setHud(engineRef.current!.getHudSnapshot());
                        }}
                        className={`rounded-lg px-1.5 py-1 text-center border transition-colors cursor-pointer whitespace-nowrap ${
                          !slot.unlocked
                            ? 'bg-slate-950/70 border-slate-800 text-slate-600'
                            : isActive
                            ? 'bg-amber-400 border-slate-950 text-slate-950 font-extrabold'
                            : 'bg-slate-800/90 border-slate-700 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        <div className="text-[10px] font-extrabold leading-tight">
                          {slot.keyHint} {slot.name.slice(0, 4)}
                        </div>
                        <div className="font-mono-num text-[9px] leading-tight opacity-85">
                          {!slot.unlocked ? '--' : slot.ammo < 0 ? '∞' : slot.ammo}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wanted Stars & Busted Meter */}
              {hud.wantedLevel > 0 && (
                <div className="bg-slate-900/95 border-2 border-rose-500 rounded-xl px-3 py-1.5 text-white shadow-lg">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-4 h-4 ${
                            s <= hud.wantedLevel
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-extrabold text-rose-300">
                      {hud.hiddenInShade ? 'HIDING' : 'WANTED'}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all duration-100"
                      style={{ width: `${Math.round(hud.wantedProgress * 100)}%` }}
                    />
                  </div>
                  {hud.bustProgress > 0 && (
                    <div className="mt-1.5">
                      <div className="flex items-center justify-between text-[10px] font-extrabold text-rose-400">
                        <span>BUSTED!</span>
                        <span className="font-mono-num">{Math.round(hud.bustProgress * 100)}%</span>
                      </div>
                      <div className="mt-0.5 h-2 w-full bg-slate-800 rounded-full overflow-hidden border border-rose-500/60">
                        <div
                          className="h-full bg-rose-500 transition-all duration-75"
                          style={{ width: `${Math.round(hud.bustProgress * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Active Random Event Card */}
              {hud.randomEvent && (
                <div
                  className={`pointer-events-auto bg-slate-900/95 border-2 rounded-xl px-3 py-2 text-white shadow-lg ${
                    hud.randomEvent.type === 'race'
                      ? 'border-cyan-400'
                      : hud.randomEvent.type === 'wallet'
                      ? 'border-amber-400'
                      : 'border-emerald-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold">
                      {hud.randomEvent.type === 'race' ? (
                        <Flag className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      ) : hud.randomEvent.type === 'wallet' ? (
                        <Wallet className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : (
                        <Tag className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                      <span>{hud.randomEvent.title}</span>
                    </div>
                    <span className="font-mono-num text-xs font-extrabold text-amber-300">
                      {Math.ceil(hud.randomEvent.timeLeft)}s
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">{hud.randomEvent.subtitle}</p>
                  {hud.randomEvent.type === 'sale' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        soundEngine.playClick();
                        setShopOpen(true);
                      }}
                      className="mt-1.5 w-full py-1 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                    >
                      Open 40% Off Shop
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Top-Right Action Buttons + Mini-Map */}
            <div className="flex flex-col items-end gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    setShopOpen(true);
                  }}
                  className="px-2.5 sm:px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs border-2 border-slate-950 shadow-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Shop</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    setCustomOpen(true);
                  }}
                  className="px-2.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs border-2 border-slate-950 shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Customize outfit and car colors"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Style</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    setCloudOpen(true);
                  }}
                  className="px-2.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-amber-300 font-bold text-xs border-2 border-slate-700 shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  aria-label="Leaderboard and Cloud Save"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Ranks</span>
                </button>

                <button
                  type="button"
                  onClick={handlePause}
                  className="px-2.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white font-bold text-xs border-2 border-slate-700 shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  aria-label={hud.mode === 'PAUSED' ? 'Resume game' : 'Pause game'}
                >
                  {hud.mode === 'PAUSED' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{hud.mode === 'PAUSED' ? 'Resume' : 'Pause'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRestart}
                  className="px-2.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white font-bold text-xs border-2 border-slate-700 shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  aria-label="Restart game"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Restart</span>
                </button>

                <button
                  type="button"
                  onClick={handleCycleRadio}
                  className={`px-2.5 py-2 rounded-xl font-bold text-xs border-2 shadow-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    radioStation === 0
                      ? 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border-slate-700'
                      : 'bg-violet-500 hover:bg-violet-400 text-white border-slate-950'
                  }`}
                  title="Switch Radio Station (R)"
                  aria-label="Switch radio station"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{RADIO_STATIONS[radioStation]?.shortName ?? 'Off'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="px-2.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-white font-bold text-xs border-2 border-slate-700 shadow-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                </button>
              </div>

              {/* Mini-Map */}
              <div className="bg-slate-900/95 border-2 border-slate-700 rounded-xl p-1 shadow-lg">
                <canvas
                  ref={minimapRef}
                  width={148}
                  height={111}
                  className="w-[116px] h-[87px] sm:w-[148px] sm:h-[111px] rounded-lg block"
                />
                {hud.inCar && (
                  <div className="px-1.5 pt-1 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
                      <span className="flex items-center gap-1">
                        <CarFront className="w-3 h-3 text-sky-400" />
                        {hud.carHp <= 0 ? 'STALLED' : hud.carHp < 65 ? 'DAMAGED' : 'DRIVING'}
                      </span>
                      <span className="font-mono-num text-amber-300">{hud.speedMph} MPH</span>
                    </div>
                    {hud.carHp < 100 && (
                      <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${hud.carHp <= 30 ? 'bg-rose-500' : 'bg-amber-400'}`}
                          style={{ width: `${Math.max(0, Math.min(100, hud.carHp))}%` }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom-Center Mission & Action Prompts */}
          <div className="flex flex-col items-center gap-2 pb-16 md:pb-1">
            {/* NPC Speech Card */}
            {npcChat && (
              <div
                className={`pointer-events-auto max-w-md w-full rounded-xl px-3.5 py-2.5 shadow-xl border-2 flex items-start gap-2.5 ${
                  npcChat.error
                    ? 'bg-rose-950/95 border-rose-500 text-rose-100'
                    : 'bg-white/95 border-slate-950 text-slate-900'
                }`}
              >
                <MessageCircle
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    npcChat.error ? 'text-rose-400' : 'text-sky-600'
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-bold opacity-75">
                    <span>Citizen</span>
                    <span>·</span>
                    <span>{npcChat.timeLabel}</span>
                    <span>·</span>
                    <span className="font-mono-num">${npcChat.money}</span>
                  </div>
                  <p className="text-xs sm:text-sm font-bold leading-snug mt-0.5">
                    {npcChat.error ? npcChat.error : npcChat.text}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNpcChat(null);
                    engineRef.current!.clearPedestrianSpeech();
                  }}
                  className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 cursor-pointer ${
                    npcChat.error ? 'hover:bg-rose-900 text-rose-200' : 'hover:bg-slate-200 text-slate-600'
                  }`}
                  aria-label="Close NPC chat"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Contextual Interaction Hint */}
            {(hud.nearCarPrompt || hud.nearShopPrompt || hud.nearJobPrompt || hud.nearPedestrianPrompt) && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(hud.nearCarPrompt || hud.nearShopPrompt || hud.nearJobPrompt) && (
                  <div className="bg-slate-900/95 border-2 border-amber-400 rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white shadow-lg">
                    {hud.nearShopPrompt
                      ? 'Press E to Open Shop'
                      : hud.nearJobPrompt
                      ? `Press E to Start ${hud.nearJobPrompt.label}`
                      : 'Press E to Drive Car'}
                  </div>
                )}
                {hud.nearPedestrianPrompt && (
                  <button
                    type="button"
                    onClick={() => void triggerNpcChat()}
                    className="pointer-events-auto bg-slate-900/95 hover:bg-slate-800 border-2 border-sky-400 rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-sky-200 shadow-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
                    <span>Press T to Chat</span>
                  </button>
                )}
              </div>
            )}

            {/* Active Mission Card */}
            {hud.activeJob ? (
              <div className="pointer-events-auto bg-slate-900/95 border-2 border-slate-700 rounded-xl px-4 py-2.5 text-white shadow-xl flex items-center gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-extrabold">
                    <span className={hud.activeJob.phase === 'pickup' ? 'text-amber-300' : 'text-emerald-400'}>
                      {hud.activeJob.phase === 'pickup' ? 'PICK UP' : 'DROP OFF'}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span>{hud.activeJob.title}</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Go to{' '}
                    <span className="font-bold text-white">
                      {hud.activeJob.phase === 'pickup'
                        ? hud.activeJob.pickupLabel
                        : hud.activeJob.dropoffLabel}
                    </span>{' '}
                    · <span className="font-mono-num text-emerald-400 font-bold">+${hud.activeJob.reward}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono-num text-lg font-extrabold ${
                      hud.activeJob.timeLeft <= 8 ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {Math.ceil(hud.activeJob.timeLeft)}s
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      engineRef.current!.cancelJob();
                      setHud(engineRef.current!.getHudSnapshot());
                    }}
                    className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 cursor-pointer"
                    aria-label="Cancel job"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              /* Quick Job Launcher Strip */
              <div className="pointer-events-auto flex items-center gap-2 bg-slate-900/90 border-2 border-slate-700 rounded-xl p-1.5 shadow-lg">
                <span className="text-[11px] font-bold text-slate-400 pl-2 hidden sm:inline">Jobs:</span>
                <button
                  type="button"
                  onClick={() => handleStartJob('pizza')}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/90 hover:bg-rose-400 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Pizza
                </button>
                <button
                  type="button"
                  onClick={() => handleStartJob('taxi')}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Taxi
                </button>
                <button
                  type="button"
                  onClick={() => handleStartJob('package')}
                  className="px-3 py-1.5 rounded-lg bg-indigo-500/90 hover:bg-indigo-400 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  Package
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MOBILE ON-SCREEN JOYSTICK & ACTION BUTTON */}
      {hud.mode === 'PLAYING' && !shopOpen && !cloudOpen && !customOpen && !wheelOpen && (
        <TouchJoystick
          inCar={hud.inCar}
          canInteract={hud.nearCarPrompt || hud.nearShopPrompt || Boolean(hud.nearJobPrompt)}
          canChat={hud.nearPedestrianPrompt}
          activeWeapon={hud.activeWeapon}
          hasAmmo={hasActiveAmmo}
          onMove={(jx, jy) => {
            const engine = engineRef.current!;
            engine.input.joyX = jx;
            engine.input.joyY = jy;
          }}
          onInteract={() => {
            engineRef.current!.triggerInteract();
            setHud(engineRef.current!.getHudSnapshot());
          }}
          onHonk={() => {
            engineRef.current!.triggerHonk();
          }}
          onPunch={() => {
            engineRef.current!.triggerPunch();
            setHud(engineRef.current!.getHudSnapshot());
          }}
          onFireStart={() => {
            const engine = engineRef.current!;
            engine.isFiring = true;
            engine.fireWeapon(false);
            setHud(engine.getHudSnapshot());
          }}
          onFireEnd={() => {
            engineRef.current!.isFiring = false;
          }}
          onChat={() => {
            void triggerNpcChat();
          }}
        />
      )}

      {/* WEAPON WHEEL MODAL */}
      <WeaponWheel
        open={wheelOpen}
        activeWeapon={hud.activeWeapon}
        weapons={hud.weapons}
        onSelect={(id) => {
          engineRef.current!.selectWeapon(id);
          setHud(engineRef.current!.getHudSnapshot());
        }}
        onClose={() => setWheelOpen(false)}
      />

      {/* WASTED MODAL */}
      {hud.mode === 'WASTED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-slate-900 border-2 border-amber-500 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-3">
              <HeartPulse className="w-6 h-6 text-amber-400" />
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-amber-400">
              WASTED!
            </h2>
            <p className="text-sm text-slate-300 mt-2">
              {hud.gameOverReason || 'You got patched up at Hustle General Hospital.'}
            </p>
            <div className="mt-4 py-3 px-4 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Hospital Fee</span>
                <span className="font-mono-num font-extrabold text-rose-400">-${hud.lastWastedPenalty}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Remaining Cash</span>
                <span className="font-mono-num font-extrabold text-emerald-400">${hud.money}</span>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleContinueFromWasted}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base cursor-pointer whitespace-nowrap"
              >
                Leave Hospital
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                Restart Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUSTED MODAL */}
      {hud.mode === 'BUSTED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-slate-900 border-2 border-rose-500 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center mb-3">
              <ShieldAlert className="w-6 h-6 text-rose-400" />
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-wide text-rose-400">
              BUSTED!
            </h2>
            <p className="text-sm text-slate-300 mt-2">
              Hustle City PD caught up with you. You were released at the nearest police station with your wanted level cleared.
            </p>
            <div className="mt-4 py-3 px-4 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">10% Police Fine</span>
                <span className="font-mono-num font-extrabold text-rose-400">-${hud.lastBustFine}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Remaining Cash</span>
                <span className="font-mono-num font-extrabold text-emerald-400">${hud.money}</span>
              </div>
              {hud.bustedMissionFailed && (
                <div className="pt-1 border-t border-slate-700 text-amber-300 font-bold">
                  Active mission failed!
                </div>
              )}
            </div>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleContinueFromBusted}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base cursor-pointer"
              >
                Back on the Street
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
              >
                Restart Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE & GAME OVER MODAL */}
      {(hud.mode === 'PAUSED' || hud.mode === 'GAME_OVER') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
          <div className="max-w-sm w-full rounded-2xl bg-slate-900 border-2 border-slate-700 p-6 text-center text-white shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-amber-400">
              {hud.mode === 'PAUSED' ? 'Game Paused' : 'Knockout!'}
            </h2>
            <p className="text-sm text-slate-300 mt-2">
              {hud.mode === 'PAUSED'
                ? 'Take a breather or jump back into Hustle City.'
                : hud.gameOverReason || 'Ready for another run around Hustle City?'}
            </p>
            <div className="mt-4 py-3 px-4 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-around text-xs">
              <div>
                <div className="text-slate-400">Cash</div>
                <div className="font-mono-num text-base font-bold text-emerald-400">${hud.money}</div>
              </div>
              <div>
                <div className="text-slate-400">Best Score</div>
                <div className="font-mono-num text-base font-bold text-amber-300">${hud.bestScore}</div>
              </div>
              <div>
                <div className="text-slate-400">Jobs</div>
                <div className="font-mono-num text-base font-bold text-white">{hud.jobsCompleted}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleStart}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base cursor-pointer"
              >
                {hud.mode === 'PAUSED' ? 'Resume Game' : 'Play Again'}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
              >
                Restart Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SHOP MODAL */}
      <ShopModal
        open={shopOpen}
        money={hud.money}
        carTier={hud.carTier}
        apartmentTier={hud.apartmentTier}
        carDamaged={hud.carDamaged}
        flashSaleActive={hud.randomEvent?.type === 'sale'}
        onClose={() => setShopOpen(false)}
        onBuyFood={(cost, hunger, energy, health, label) => {
          engineRef.current!.buyFood(cost, hunger, energy, health, label);
          setHud(engineRef.current!.getHudSnapshot());
        }}
        onBuyCar={(tier, cost) => {
          engineRef.current!.buyCarUpgrade(tier, cost);
          setHud(engineRef.current!.getHudSnapshot());
        }}
        onRepairCar={(cost) => {
          engineRef.current!.repairAllOwnedCars(cost);
          setHud(engineRef.current!.getHudSnapshot());
        }}
        onBuyApartment={(tier, cost) => {
          engineRef.current!.buyApartmentUpgrade(tier, cost);
          setHud(engineRef.current!.getHudSnapshot());
        }}
      />

      {/* CUSTOMIZATION MODAL */}
      <CustomizeModal
        open={customOpen}
        outfitColor={hud.outfitColor}
        capColor={hud.capColor}
        carColor={hud.carColor}
        carTier={hud.carTier}
        onClose={() => setCustomOpen(false)}
        onSelectOutfitColor={(color) => {
          engineRef.current!.setOutfitColor(color);
          setHud(engineRef.current!.getHudSnapshot());
        }}
        onSelectCapColor={(color) => {
          engineRef.current!.setCapColor(color);
          setHud(engineRef.current!.getHudSnapshot());
        }}
        onSelectCarColor={(color) => {
          engineRef.current!.setCarColor(color);
          setHud(engineRef.current!.getHudSnapshot());
        }}
      />

      {/* CLOUD SAVE & LEADERBOARD MODAL */}
      <LeaderboardModal
        open={cloudOpen}
        user={user}
        authReady={authReady}
        records={leaderboard}
        loading={lbLoading}
        error={lbError}
        onClose={() => setCloudOpen(false)}
        onSignIn={async () => {
          try {
            await signInWithGoogle();
          } catch {
            setLbError('Sign-in was cancelled or blocked by popup settings.');
          }
        }}
        onSignOut={async () => {
          await logOut();
        }}
        onSyncNow={async () => {
          await syncSaveToCloud(engineRef.current!.save);
          await loadLeaderboardData();
        }}
      />
    </div>
  );
}

function MeterRow({
  label,
  value,
  max,
  barColor,
}: {
  label: string;
  value: number;
  max: number;
  barColor: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-9 font-bold text-slate-300">{label}</span>
      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full ${barColor} transition-all duration-150`} style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono-num w-8 text-right font-bold text-slate-200">{value}</span>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HustleCityGame />
    </ErrorBoundary>
  );
}
