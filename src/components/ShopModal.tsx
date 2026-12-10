import { CarFront, Home, Tag, Utensils, X } from 'lucide-react';

interface ShopModalProps {
  open: boolean;
  money: number;
  carTier: number;
  apartmentTier: number;
  carDamaged: boolean;
  flashSaleActive: boolean;
  onClose: () => void;
  onBuyFood: (cost: number, hunger: number, energy: number, health: number, label: string) => void;
  onBuyCar: (tier: number, cost: number) => void;
  onRepairCar: (cost: number) => void;
  onBuyApartment: (tier: number, cost: number) => void;
}

const FOOD_ITEMS = [
  { id: 'taco', name: 'Street Taco', detail: '+35 Food · +10 Health', cost: 15, hunger: 35, energy: 10, health: 10 },
  { id: 'espresso', name: 'Nitro Espresso', detail: '+45 Energy · +10 Food', cost: 20, hunger: 10, energy: 45, health: 5 },
  { id: 'pizza', name: "Tony's Slice Combo", detail: '+65 Food · +25 Health', cost: 28, hunger: 65, energy: 25, health: 25 },
];

const CAR_UPGRADES = [
  { tier: 1, name: 'Bolt Sport Coupe', detail: 'Higher top speed + racing stripe', cost: 220 },
  { tier: 2, name: 'Apex Turbo GT', detail: 'Max city velocity + rear spoiler', cost: 480 },
];

const APARTMENT_UPGRADES = [
  { tier: 1, name: 'Terrace Loft', detail: '125 Max Energy · +$45 Daily Bonus', cost: 260 },
  { tier: 2, name: 'Skyline Penthouse', detail: '150 Max Energy · +$90 Daily Bonus', cost: 560 },
];

export function ShopModal({
  open,
  money,
  carTier,
  apartmentTier,
  carDamaged,
  flashSaleActive,
  onClose,
  onBuyFood,
  onBuyCar,
  onRepairCar,
  onBuyApartment,
}: ShopModalProps) {
  if (!open) return null;

  const getPrice = (base: number) => (flashSaleActive ? Math.round(base * 0.6) : base);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-slate-900 border-2 border-slate-700 text-slate-100 shadow-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-white">
              Hustle Mart & Motors
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Cash Balance: <span className="font-mono-num font-bold text-emerald-400">${money}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 transition-colors cursor-pointer"
            aria-label="Close shop"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {flashSaleActive && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-amber-400/15 border border-amber-400/60 flex items-center gap-2.5 text-amber-300 text-xs font-bold">
            <Tag className="w-4 h-4 shrink-0" />
            <span>Flash Sale Active: 40% Off all food, cars, and apartment upgrades!</span>
          </div>
        )}

        <div className="space-y-6 mt-5">
          {/* Food & Stamina */}
          <section>
            <div className="flex items-center gap-2 text-sm font-bold text-amber-300 mb-3">
              <Utensils className="w-4 h-4" />
              <span>Food & Energy</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {FOOD_ITEMS.map((item) => {
                const price = getPrice(item.cost);
                const canAfford = money >= price;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyFood(item.cost, item.hunger, item.energy, item.health, item.name)}
                    className={`text-left p-3.5 rounded-xl border transition-colors ${
                      canAfford
                        ? 'bg-slate-800/90 border-slate-700 hover:border-amber-400 cursor-pointer'
                        : 'bg-slate-800/40 border-slate-800 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white">{item.name}</span>
                      <span className="font-mono-num text-xs font-bold text-emerald-400">
                        {flashSaleActive && (
                          <span className="line-through text-slate-500 mr-1">${item.cost}</span>
                        )}
                        ${price}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{item.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Faster Car Upgrades */}
          <section>
            <div className="flex items-center gap-2 text-sm font-bold text-sky-300 mb-3">
              <CarFront className="w-4 h-4" />
              <span>Faster Cars</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CAR_UPGRADES.map((up) => {
                const price = getPrice(up.cost);
                const owned = carTier >= up.tier;
                const lockedPrev = carTier < up.tier - 1;
                const canBuy = !owned && !lockedPrev && money >= price;
                return (
                  <button
                    key={up.tier}
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuyCar(up.tier, up.cost)}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      owned
                        ? 'bg-sky-950/50 border-sky-500/60'
                        : canBuy
                        ? 'bg-slate-800/90 border-slate-700 hover:border-sky-400 cursor-pointer'
                        : 'bg-slate-800/40 border-slate-800 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white">{up.name}</span>
                      <span className="font-mono-num text-xs font-bold text-sky-300">
                        {owned ? (
                          'Owned'
                        ) : lockedPrev ? (
                          'Unlock Tier 1'
                        ) : (
                          <>
                            {flashSaleActive && (
                              <span className="line-through text-slate-500 mr-1">${up.cost}</span>
                            )}
                            ${price}
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{up.detail}</p>
                  </button>
                );
              })}
            </div>
            {carDamaged && (
              <button
                type="button"
                disabled={money < getPrice(20)}
                onClick={() => onRepairCar(20)}
                className={`mt-3 w-full text-left p-3.5 rounded-xl border transition-colors ${
                  money >= getPrice(20)
                    ? 'bg-emerald-950/50 border-emerald-500/70 hover:border-emerald-400 cursor-pointer'
                    : 'bg-slate-800/40 border-slate-800 opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-white">Garage Repair & Tune-Up</span>
                  <span className="font-mono-num text-xs font-bold text-emerald-400">
                    {flashSaleActive && <span className="line-through text-slate-500 mr-1">$20</span>}${getPrice(20)}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">Restores all vehicle health and clears engine stalls.</p>
              </button>
            )}
          </section>

          {/* Apartment Upgrades */}
          <section>
            <div className="flex items-center gap-2 text-sm font-bold text-violet-300 mb-3">
              <Home className="w-4 h-4" />
              <span>Apartment Upgrades</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {APARTMENT_UPGRADES.map((up) => {
                const price = getPrice(up.cost);
                const owned = apartmentTier >= up.tier;
                const lockedPrev = apartmentTier < up.tier - 1;
                const canBuy = !owned && !lockedPrev && money >= price;
                return (
                  <button
                    key={up.tier}
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onBuyApartment(up.tier, up.cost)}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      owned
                        ? 'bg-violet-950/50 border-violet-500/60'
                        : canBuy
                        ? 'bg-slate-800/90 border-slate-700 hover:border-violet-400 cursor-pointer'
                        : 'bg-slate-800/40 border-slate-800 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white">{up.name}</span>
                      <span className="font-mono-num text-xs font-bold text-violet-300">
                        {owned ? (
                          'Owned'
                        ) : lockedPrev ? (
                          'Unlock Loft'
                        ) : (
                          <>
                            {flashSaleActive && (
                              <span className="line-through text-slate-500 mr-1">${up.cost}</span>
                            )}
                            ${price}
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{up.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
