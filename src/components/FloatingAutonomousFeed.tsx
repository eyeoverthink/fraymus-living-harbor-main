import React, { useState, useEffect } from 'react';
import { autonomousCityEngine, type SettlementState, type UnifiedWorldEvent } from '../shared/autonomousCityLogic';

interface FloatingAutonomousFeedProps {
  onOpenFaceLab: () => void;
}

type FeedFilter = 'all' | 'action' | 'construction' | 'reflection';

export const FloatingAutonomousFeed: React.FC<FloatingAutonomousFeedProps> = ({ onOpenFaceLab }) => {
  const [state, setState] = useState<SettlementState>(() => autonomousCityEngine.getSnapshot());
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [collapsed, setCollapsed] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = autonomousCityEngine.subscribe((next) => {
      setState(next);
    });
    return unsubscribe;
  }, []);

  const filteredEvents = state.events.filter((ev) => {
    if (filter === 'all') return true;
    if (filter === 'action') return ev.type === 'citizen.action' || ev.type.startsWith('citizen.');
    if (filter === 'construction') return ev.type.startsWith('construction.') || ev.type.startsWith('district.');
    if (filter === 'reflection') return ev.type === 'memory.reflection';
    return true;
  });

  const latestEvent = state.events[0];

  const getActorBadgeColor = (actorId: string) => {
    if (actorId.includes('ai')) return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30';
    if (actorId === 'red_dawn') return 'bg-red-500/20 text-red-300 border-red-500/30';
    if (actorId === 'blue_forge') return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
    if (actorId === 'wendel') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
    if (actorId === 'mina') return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
    return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
  };

  const getEventText = (ev: UnifiedWorldEvent) => {
    if (ev.payload.action) return ev.payload.action;
    if (ev.payload.reflection) return `“${ev.payload.reflection}”`;
    if (ev.payload.structure && ev.type === 'construction.completed') {
      return `Finished building ${ev.payload.structure} (Occupancy: ${ev.payload.occupants || 6} beds).`;
    }
    if (ev.payload.structure && ev.type === 'construction.proposed') {
      return `Proposed new construction: ${ev.payload.structure}.`;
    }
    if (ev.payload.alert) return ev.payload.alert;
    return JSON.stringify(ev.payload);
  };

  const getEventIcon = (type: string) => {
    if (type.startsWith('construction.')) return '🏗️';
    if (type === 'citizen.action') return '⚡';
    if (type === 'memory.reflection') return '💭';
    if (type.startsWith('district.')) return '🌐';
    return '📜';
  };

  return (
    <div className="fixed bottom-24 left-4 z-40 max-w-md w-full select-none font-sans pointer-events-auto transition-all duration-300">
      {collapsed ? (
        /* Collapsed Floating Pill */
        <div
          onClick={() => setCollapsed(false)}
          className="bg-slate-950/85 hover:bg-slate-900/90 border border-amber-500/40 rounded-full px-4 py-2.5 backdrop-blur-md shadow-2xl flex items-center justify-between gap-3 cursor-pointer group transition"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
            <span className="text-[11px] font-bold text-amber-300 font-mono flex-shrink-0">FACE Day {state.day}</span>
            <span className="text-xs text-slate-300 truncate font-mono">
              {latestEvent ? `${getEventIcon(latestEvent.type)} ${latestEvent.actorId}: ${getEventText(latestEvent)}` : 'Civilization feed idle.'}
            </span>
          </div>
          <span className="text-xs text-slate-400 group-hover:text-white font-bold ml-1">▲</span>
        </div>
      ) : (
        /* Expanded Floating Live Feed Card */
        <div className="bg-slate-950/90 border border-amber-500/40 rounded-2xl p-4 backdrop-blur-lg shadow-2xl text-slate-100 space-y-3">
          
          {/* Card Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <h4 className="text-xs font-bold text-amber-400 font-display tracking-wide uppercase">
                FACE Autonomous Live Feed
              </h4>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono border border-amber-500/30">
                Day {state.day} · Cell #{state.urbanCellCount}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => autonomousCityEngine.advanceSimulationDay()}
                className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] rounded-lg transition cursor-pointer shadow"
                title="Advance 1 Simulation Day"
              >
                ▶ Step Day
              </button>
              <button
                onClick={onOpenFaceLab}
                className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] rounded-lg transition cursor-pointer"
                title="Open Fraynix Lab & Simulation Panel"
              >
                Lab
              </button>
              <button
                onClick={() => setCollapsed(true)}
                className="w-6 h-6 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center text-xs transition cursor-pointer"
                title="Minimize Feed"
              >
                ▼
              </button>
            </div>
          </div>

          {/* Filter Chips */}
          <div className="flex gap-1.5 overflow-x-auto text-[11px] font-mono">
            {[
              { id: 'all', label: 'All Events' },
              { id: 'action', label: '⚡ Actions' },
              { id: 'construction', label: '🏗️ Builds' },
              { id: 'reflection', label: '💭 Memories' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id as FeedFilter)}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer whitespace-nowrap ${
                  filter === f.id
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                    : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Scrollable Events Stream */}
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {filteredEvents.map((ev) => (
              <div
                key={ev.eventId}
                className="bg-slate-900/80 hover:bg-slate-900 border border-slate-800/80 rounded-xl p-2.5 text-xs transition space-y-1"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <div className="flex items-center gap-1.5">
                    <span>{getEventIcon(ev.type)}</span>
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${getActorBadgeColor(ev.actorId)}`}>
                      {ev.actorId}
                    </span>
                    <span className="text-slate-500">Day {ev.day}</span>
                  </div>
                  <span className="text-slate-500">{ev.eventId}</span>
                </div>
                <div className="text-slate-200 text-[11px] leading-relaxed pl-1">
                  {getEventText(ev)}
                </div>
              </div>
            ))}
          </div>

          {/* Mini Resource Footer */}
          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span className="text-amber-300">Pop: {state.population}/{state.housingCapacity}</span>
            <span className="text-emerald-400">Food: {state.foodReserves}%</span>
            <span className="text-cyan-400">Energy: {state.energyReserves}%</span>
            <span className="text-purple-400">Materials: {state.constructionMaterials}%</span>
          </div>

        </div>
      )}
    </div>
  );
};
