import {
  Compass,
  Film,
  Globe,
  MapPin,
  Navigation,
  Radio,
  Snowflake,
  Store,
  Sun,
  Theater,
  Waves,
  X,
} from 'lucide-react';
import type { StreetLandmark } from '../game/firstStreetCore';
import {
  WORLD_CITIES,
  WORLD_LANDMARKS,
  type CityClimateState,
  type CityId,
  type WorldLandmark,
} from '../game/multiCityWorld';
import type { FirstStreetHudState } from '../game/types';

interface QuickTripModalProps {
  firstStreet: FirstStreetHudState;
  activeCityId: CityId;
  cityClimates: Record<CityId, CityClimateState>;
  onTrip: (landmarkId: string) => void;
  onOpenCinemaControls: () => void;
  onClose: () => void;
}

const CATEGORY_STYLE: Record<
  StreetLandmark['category'],
  { label: string; badgeClass: string; iconClass: string }
> = {
  cinema: {
    label: 'Outdoor Cinema',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/35',
    iconClass: 'text-amber-300',
  },
  culture: {
    label: 'Grand Landmark',
    badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-400/35',
    iconClass: 'text-teal-300',
  },
  shop: {
    label: 'Corner Shop',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35',
    iconClass: 'text-emerald-300',
  },
  radio: {
    label: 'Broadcast',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/35',
    iconClass: 'text-rose-300',
  },
  plaza: {
    label: 'Town Square',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-400/35',
    iconClass: 'text-sky-300',
  },
  harbor: {
    label: 'Strait & Coast',
    badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/35',
    iconClass: 'text-cyan-300',
  },
};

function CategoryIcon({ category, className }: { category: StreetLandmark['category']; className: string }) {
  if (category === 'cinema') return <Film className={className} />;
  if (category === 'culture') return <Theater className={className} />;
  if (category === 'shop') return <Store className={className} />;
  if (category === 'radio') return <Radio className={className} />;
  if (category === 'harbor') return <Waves className={className} />;
  return <MapPin className={className} />;
}

function LandmarkCard({
  lm,
  onSelect,
}: {
  lm: WorldLandmark;
  onSelect: (id: string) => void;
}) {
  const style = CATEGORY_STYLE[lm.category];
  return (
    <div className="bg-slate-900/75 border border-white/10 hover:border-white/25 rounded-xl p-3 flex flex-col justify-between gap-2.5 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <CategoryIcon category={lm.category} className={`w-4 h-4 shrink-0 ${style.iconClass}`} />
            <h4 className="font-display text-sm font-bold text-white truncate">{lm.name}</h4>
          </div>
          <p className="text-xs text-slate-400 mt-1 leading-snug">{lm.subtitle}</p>
        </div>
        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border shrink-0 ${style.badgeClass}`}>
          {style.label}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
        <span className="text-[11px] font-mono-num text-slate-400">
          {lm.residentId
            ? `Host: ${lm.residentId[0].toUpperCase()}${lm.residentId.slice(1)}`
            : lm.cityScope === 'frostspire'
              ? 'Frostspire Crossing'
              : lm.cityScope === 'bridge' || lm.cityScope === 'world'
                ? 'Inter-City Strait'
                : 'Harborblock Bay'}
        </span>
        <button
          type="button"
          data-testid={`quick-trip-${lm.id}`}
          onClick={() => onSelect(lm.id)}
          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5" />
          Go
        </button>
      </div>
    </div>
  );
}

export function QuickTripModal({
  firstStreet,
  activeCityId,
  cityClimates,
  onTrip,
  onOpenCinemaControls,
  onClose,
}: QuickTripModalProps) {
  const worldAndBridge = WORLD_LANDMARKS.filter((l) => l.cityScope === 'world' || l.cityScope === 'bridge');
  const frostspireLandmarks = WORLD_LANDMARKS.filter((l) => l.cityScope === 'frostspire');
  const harborblockLandmarks = WORLD_LANDMARKS.filter((l) => l.cityScope === 'harborblock');

  const hbClimate = cityClimates.harborblock;
  const fsClimate = cityClimates.frostspire;

  const handleSelect = (id: string) => {
    onTrip(id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4"
      data-testid="quick-trip-modal"
    >
      <div className="w-full max-w-3xl bg-[#101929] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center">
              <Globe className="w-4.5 h-4.5 text-sky-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                World Atlas &amp; Inter-City Quick Trip
              </h2>
              <p className="text-xs text-slate-400">
                Travel across the Grand Strait Suspension Bridge, inter-city ferries, and both coastal cities
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Quick Trip Map"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Regional Weather Comparison Strip */}
        <div className="px-5 py-3 bg-[#0b1220] border-b border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
              activeCityId === 'harborblock'
                ? 'bg-amber-500/10 border-amber-400/40'
                : 'bg-slate-900/70 border-white/10'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-amber-300">
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span>{WORLD_CITIES.harborblock.name}</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {WORLD_CITIES.harborblock.biome}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-sm font-bold text-white">{hbClimate.temperatureC}°C</div>
              <div className="text-[10px] capitalize text-teal-300">
                {hbClimate.weather} · {hbClimate.season}
              </div>
            </div>
          </div>

          <div
            className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
              activeCityId === 'frostspire'
                ? 'bg-sky-500/10 border-sky-400/40'
                : 'bg-slate-900/70 border-white/10'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-sky-300">
                <Snowflake className="w-3.5 h-3.5 shrink-0" />
                <span>{WORLD_CITIES.frostspire.name}</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {WORLD_CITIES.frostspire.biome}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-num text-sm font-bold text-white">{fsClimate.temperatureC}°C</div>
              <div className="text-[10px] capitalize text-sky-300">
                {fsClimate.weather} · {fsClimate.season}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable World Sections */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* World Panorama & Grand Bridge */}
          <section>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300 mb-2.5">
              <Compass className="w-3.5 h-3.5" />
              <span>Archipelago Views &amp; Grand Strait Suspension Bridge</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {worldAndBridge.map((lm) => (
                <LandmarkCard key={lm.id} lm={lm} onSelect={handleSelect} />
              ))}
            </div>
          </section>

          {/* Frostspire Crossing (New Nordic Alpine City) */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                <Snowflake className="w-3.5 h-3.5" />
                <span>Frostspire Crossing — Nordic Alpine City</span>
              </div>
              <span className="text-[11px] text-slate-400">
                Tip: type &ldquo;sunset in frostspire&rdquo; to change local climate
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {frostspireLandmarks.map((lm) => (
                <LandmarkCard key={lm.id} lm={lm} onSelect={handleSelect} />
              ))}
            </div>
          </section>

          {/* Harborblock Bay */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                <Sun className="w-3.5 h-3.5" />
                <span>Harborblock Bay &amp; First Street ({firstStreet.districtNodeCount}-Node District)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCinemaControls();
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-semibold cursor-pointer shrink-0"
              >
                First Street TV Controls
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {harborblockLandmarks.map((lm) => (
                <LandmarkCard key={lm.id} lm={lm} onSelect={handleSelect} />
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
