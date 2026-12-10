import { CarFront, Check, Palette, User, X } from 'lucide-react';
import { CAP_COLORS, CAR_COLORS, OUTFIT_COLORS } from '../game/types.ts';
import { getPlayerCarVisuals } from '../game/world.ts';

interface CustomizeModalProps {
  open: boolean;
  outfitColor: string;
  capColor: string;
  carColor: string;
  carTier: number;
  onClose: () => void;
  onSelectOutfitColor: (color: string) => void;
  onSelectCapColor: (color: string) => void;
  onSelectCarColor: (color: string) => void;
}

export function CustomizeModal({
  open,
  outfitColor,
  capColor,
  carColor,
  carTier,
  onClose,
  onSelectOutfitColor,
  onSelectCapColor,
  onSelectCarColor,
}: CustomizeModalProps) {
  if (!open) return null;

  const carSpecs = getPlayerCarVisuals(carTier);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl bg-slate-900 border-2 border-slate-700 text-slate-100 shadow-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center border-2 border-slate-950">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white leading-tight">
                Style Garage
              </h2>
              <p className="text-xs text-slate-400">
                Customize your character outfit and personal ride
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
            aria-label="Close customization menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Top-Down Previews */}
        <div className="grid grid-cols-2 gap-3 mt-5">
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3 flex flex-col items-center">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Character
            </span>
            <svg viewBox="0 0 80 64" className="w-24 h-16" aria-hidden="true">
              <ellipse cx="42" cy="36" rx="16" ry="15" fill="rgba(15, 23, 42, 0.35)" />
              {/* Backpack */}
              <rect
                x="18"
                y="22"
                width="11"
                height="20"
                rx="4"
                fill="#f59e0b"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              {/* Outfit / Jacket */}
              <rect
                x="26"
                y="16"
                width="22"
                height="32"
                rx="8"
                fill={outfitColor}
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              {/* Head */}
              <circle
                cx="42"
                cy="32"
                r="11"
                fill="#fde68a"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              {/* Baseball Cap */}
              <path
                d="M 41 21 A 11 11 0 0 0 41 43 Z"
                fill={capColor}
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              <rect
                x="43"
                y="25"
                width="10"
                height="14"
                rx="4"
                fill={capColor}
                stroke="#0f172a"
                strokeWidth="2.5"
              />
            </svg>
          </div>

          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3 flex flex-col items-center">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              {carSpecs.name}
            </span>
            <svg viewBox="0 0 110 64" className="w-28 h-16" aria-hidden="true">
              {/* Shadow */}
              <rect x="20" y="18" width="72" height="36" rx="10" fill="rgba(15, 23, 42, 0.35)" />
              {/* Wheels */}
              <rect x="26" y="11" width="15" height="6" rx="2" fill="#0f172a" />
              <rect x="65" y="11" width="15" height="6" rx="2" fill="#0f172a" />
              <rect x="26" y="47" width="15" height="6" rx="2" fill="#0f172a" />
              <rect x="65" y="47" width="15" height="6" rx="2" fill="#0f172a" />
              {/* Body */}
              <rect
                x="18"
                y="14"
                width="72"
                height="36"
                rx="10"
                fill={carColor}
                stroke="#0f172a"
                strokeWidth="3"
              />
              {/* Racing stripe for upgraded cars */}
              {carTier >= 1 && (
                <rect x="21" y="28" width="66" height="8" fill={carSpecs.accent} />
              )}
              {/* Rear spoiler for Tier 2 */}
              {carTier === 2 && (
                <rect x="14" y="16" width="8" height="32" rx="2" fill="#0f172a" />
              )}
              {/* Windshield & cabin */}
              <rect
                x="41"
                y="19"
                width="31"
                height="26"
                rx="6"
                fill="#bae6fd"
                stroke="#0f172a"
                strokeWidth="2.2"
              />
              {/* Roof */}
              <rect x="40" y="22" width="20" height="20" rx="4" fill={carColor} />
              {/* Headlights */}
              <rect x="85" y="19" width="4" height="7" rx="1" fill="#fef08a" />
              <rect x="85" y="38" width="4" height="7" rx="1" fill="#fef08a" />
              {/* Taillights */}
              <rect x="19" y="19" width="3" height="7" rx="1" fill="#ef4444" />
              <rect x="19" y="38" width="3" height="7" rx="1" fill="#ef4444" />
            </svg>
          </div>
        </div>

        <div className="space-y-5 mt-5">
          {/* Outfit Color */}
          <section>
            <div className="flex items-center gap-2 text-sm font-bold text-amber-300 mb-2.5">
              <User className="w-4 h-4" />
              <span>Outfit Color</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
              {OUTFIT_COLORS.map((swatch) => {
                const selected = outfitColor.toLowerCase() === swatch.color.toLowerCase();
                return (
                  <button
                    key={swatch.color}
                    type="button"
                    onClick={() => onSelectOutfitColor(swatch.color)}
                    title={swatch.name}
                    aria-label={`Outfit color: ${swatch.name}`}
                    aria-pressed={selected}
                    className={`h-11 rounded-xl border-2 flex items-center justify-center transition-transform cursor-pointer ${
                      selected
                        ? 'border-white scale-105 ring-2 ring-amber-400'
                        : 'border-slate-950 hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch.color }}
                  >
                    {selected && <Check className="w-5 h-5 text-white drop-shadow" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Cap Color */}
          <section>
            <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
              <span>Cap Color</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
              {CAP_COLORS.map((swatch) => {
                const selected = capColor.toLowerCase() === swatch.color.toLowerCase();
                const darkCheck = swatch.color === '#f8fafc' || swatch.color === '#facc15';
                return (
                  <button
                    key={swatch.color}
                    type="button"
                    onClick={() => onSelectCapColor(swatch.color)}
                    title={swatch.name}
                    aria-label={`Cap color: ${swatch.name}`}
                    aria-pressed={selected}
                    className={`h-9 rounded-xl border-2 flex items-center justify-center transition-transform cursor-pointer ${
                      selected
                        ? 'border-white scale-105 ring-2 ring-amber-400'
                        : 'border-slate-950 hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch.color }}
                  >
                    {selected && (
                      <Check
                        className={`w-4 h-4 ${darkCheck ? 'text-slate-950' : 'text-white drop-shadow'}`}
                        strokeWidth={3}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Car Paint Color */}
          <section>
            <div className="flex items-center gap-2 text-sm font-bold text-sky-300 mb-2.5">
              <CarFront className="w-4 h-4" />
              <span>Car Color</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
              {CAR_COLORS.map((swatch) => {
                const selected = carColor.toLowerCase() === swatch.color.toLowerCase();
                const darkCheck = swatch.color === '#facc15';
                return (
                  <button
                    key={swatch.color}
                    type="button"
                    onClick={() => onSelectCarColor(swatch.color)}
                    title={swatch.name}
                    aria-label={`Car color: ${swatch.name}`}
                    aria-pressed={selected}
                    className={`h-11 rounded-xl border-2 flex items-center justify-center transition-transform cursor-pointer ${
                      selected
                        ? 'border-white scale-105 ring-2 ring-sky-400'
                        : 'border-slate-950 hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: swatch.color }}
                  >
                    {selected && (
                      <Check
                        className={`w-5 h-5 ${darkCheck ? 'text-slate-950' : 'text-white drop-shadow'}`}
                        strokeWidth={3}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-sm border-2 border-slate-950 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
