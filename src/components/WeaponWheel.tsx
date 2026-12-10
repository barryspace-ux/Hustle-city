import { Crosshair, Flame, Hand, Shield, X } from 'lucide-react';
import type { WeaponId, WeaponSlotInfo } from '../game/types.ts';

interface WeaponWheelProps {
  open: boolean;
  activeWeapon: WeaponId;
  weapons: WeaponSlotInfo[];
  onSelect: (id: WeaponId) => void;
  onClose: () => void;
}

const WEAPON_META: Record<
  WeaponId,
  { subtitle: string; accent: string; ring: string }
> = {
  fists: {
    subtitle: 'Close-range POW punch',
    accent: 'text-amber-300',
    ring: 'border-amber-400 bg-amber-500/20',
  },
  handgun: {
    subtitle: 'Accurate semi-auto',
    accent: 'text-sky-300',
    ring: 'border-sky-400 bg-sky-500/20',
  },
  uzi: {
    subtitle: 'Rapid-fire spray',
    accent: 'text-violet-300',
    ring: 'border-violet-400 bg-violet-500/20',
  },
  bazooka: {
    subtitle: 'Heavy splash rocket',
    accent: 'text-orange-300',
    ring: 'border-orange-400 bg-orange-500/20',
  },
};

function WeaponIcon({ id, className }: { id: WeaponId; className?: string }) {
  if (id === 'fists') return <Hand className={className} />;
  if (id === 'handgun') return <Crosshair className={className} />;
  if (id === 'uzi') return <Shield className={className} />;
  return <Flame className={className} />;
}

export function WeaponWheel({
  open,
  activeWeapon,
  weapons,
  onSelect,
  onClose,
}: WeaponWheelProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-slate-900/95 border-2 border-slate-700 p-5 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-amber-300">
              Weapon Wheel
            </h2>
            <p className="text-xs text-slate-400">
              Tap a slot or press keys 1–4 · Tab to close
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 cursor-pointer"
            aria-label="Close weapon wheel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {weapons.map((slot) => {
            const meta = WEAPON_META[slot.id];
            const isActive = activeWeapon === slot.id;
            const locked = !slot.unlocked;
            const ammoLabel =
              slot.ammo < 0 ? '∞' : `${slot.ammo}/${slot.maxAmmo}`;

            return (
              <button
                key={slot.id}
                type="button"
                disabled={locked}
                onClick={() => {
                  onSelect(slot.id);
                  onClose();
                }}
                className={`relative flex flex-col items-start gap-1.5 rounded-2xl p-3.5 text-left border-2 transition-all ${
                  locked
                    ? 'border-slate-800 bg-slate-950/60 opacity-45 cursor-not-allowed'
                    : isActive
                    ? `${meta.ring} cursor-pointer shadow-lg`
                    : 'border-slate-700 bg-slate-800/80 hover:border-slate-500 cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-950/80 border border-slate-700 font-mono-num text-xs font-extrabold text-slate-200">
                    {slot.keyHint}
                  </span>
                  <span
                    className={`font-mono-num text-xs font-extrabold ${
                      locked
                        ? 'text-slate-500'
                        : slot.ammo === 0
                        ? 'text-rose-400'
                        : meta.accent
                    }`}
                  >
                    {locked ? 'LOCKED' : ammoLabel}
                  </span>
                </div>

                <div className="flex items-center gap-2 mt-1">
                  <WeaponIcon
                    id={slot.id}
                    className={`w-5 h-5 shrink-0 ${
                      locked ? 'text-slate-600' : meta.accent
                    }`}
                  />
                  <span className="font-display text-base font-extrabold text-white">
                    {slot.name}
                  </span>
                </div>

                <span className="text-[11px] text-slate-400">
                  {locked ? 'Find pickup or crate' : meta.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
