import { useRef, useState } from 'react';
import type { WeaponId } from '../game/types.ts';

interface TouchJoystickProps {
  inCar: boolean;
  canInteract: boolean;
  canChat?: boolean;
  activeWeapon: WeaponId;
  hasAmmo: boolean;
  onMove: (x: number, y: number) => void;
  onInteract: () => void;
  onHonk: () => void;
  onPunch: () => void;
  onFireStart: () => void;
  onFireEnd: () => void;
  onChat?: () => void;
}

export function TouchJoystick({
  inCar,
  canInteract,
  canChat = false,
  activeWeapon,
  hasAmmo,
  onMove,
  onInteract,
  onHonk,
  onPunch,
  onFireStart,
  onFireEnd,
  onChat,
}: TouchJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const maxRadius = 40;

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy, active: true });
    onMove(dx / maxRadius, dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-4 md:hidden">
      {/* Left Analog Joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.preventDefault();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          resetStick();
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-900/75 border-2 border-white/30 flex items-center justify-center touch-none shadow-lg"
        aria-label="Movement joystick"
      >
        <div
          className="w-12 h-12 rounded-full bg-amber-400 border-2 border-slate-950 shadow-md transition-transform duration-75"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px) scale(${knob.active ? 1.06 : 1})`,
          }}
        />
      </div>

      {/* Right Action Buttons */}
      <div className="pointer-events-auto flex items-center gap-2.5">
        {canChat && onChat && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onChat();
            }}
            className="w-12 h-12 rounded-full bg-sky-400 border-2 border-slate-950 text-slate-950 font-display font-extrabold text-xs shadow-lg active:scale-95 transition-transform"
          >
            Chat
          </button>
        )}

        {inCar ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onHonk();
            }}
            className="w-14 h-14 rounded-full bg-slate-800/90 border-2 border-white/30 text-white font-bold text-xs shadow-lg active:scale-95 transition-transform"
          >
            Horn
          </button>
        ) : (
          <>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPunch();
              }}
              className="w-13 h-13 rounded-full bg-amber-500/95 border-2 border-slate-950 text-slate-950 font-display font-extrabold text-xs shadow-lg active:scale-95 transition-transform"
            >
              Punch
            </button>

            {activeWeapon !== 'fists' && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onFireStart();
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  onFireEnd();
                }}
                onPointerCancel={() => onFireEnd()}
                className={`w-14 h-14 rounded-full border-2 border-slate-950 font-display font-extrabold text-xs shadow-lg active:scale-95 transition-transform ${
                  hasAmmo
                    ? 'bg-rose-500 text-white'
                    : 'bg-slate-700 text-slate-300 opacity-80'
                }`}
              >
                Fire
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onInteract();
          }}
          className={`w-15 h-15 rounded-full border-2 border-slate-950 font-display font-extrabold text-sm shadow-lg active:scale-95 transition-transform ${
            inCar || canInteract
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-amber-400 text-slate-950 opacity-85'
          }`}
        >
          {inCar ? 'Exit' : 'Use'}
        </button>
      </div>
    </div>
  );
}

