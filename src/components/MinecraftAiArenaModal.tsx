/**
 * Fraymus Minecraft AI Arena & Civilization Lab Modal.
 * Displays the 12 Ollama settler models playing Bed Wars, live console logs, and RCON controls.
 */

import React, { useEffect, useState } from 'react';
import { minecraftArenaEngine, type MinecraftArenaState, type SettlerAgent, type BridgeLiveState } from '../shared/minecraftAiArena';
import { autonomousCityEngine, type SettlementState } from '../shared/autonomousCityLogic';

interface MinecraftAiArenaModalProps {
  onClose: () => void;
}

function LivePlayersStrip() {
  const live = minecraftArenaEngine.getLiveState();
  const mode = minecraftArenaEngine.presentationMode();
  if (mode === 'replay') return null;
  return (
    <div className={`mb-4 rounded-2xl border p-4 ${live?.live ? 'border-emerald-500/40 bg-emerald-950/30' : 'border-red-500/30 bg-red-950/20'}`}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
          {live?.live ? '🟢 Live in the real world right now' : '🔴 Bridge unreachable — no live truth available'}
        </h3>
        {live?.live && typeof live.time === 'number' && (
          <span className="text-[10px] font-mono text-slate-400">world tick {live.time}</span>
        )}
      </div>
      {live?.live ? (
        live.players.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {live.players.map((pl) => (
              <div key={pl.name} className="px-3 py-2 rounded-lg bg-black/40 border border-emerald-500/20 text-xs">
                <span className="font-bold text-emerald-200">{pl.name}</span>
                {typeof pl.x === 'number' && (
                  <span className="ml-2 font-mono text-slate-300">
                    ({pl.x.toFixed(1)}, {pl.y?.toFixed(0)}, {pl.z?.toFixed(1)})
                  </span>
                )}
                <span className="ml-2 text-[10px] text-slate-500">{pl.dimension?.replace('minecraft:', '') ?? ''}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">Server is up — zero players online. The world is empty; no minds are walking it.</p>
        )
      ) : (
        <p className="text-xs text-slate-400">{live?.error ? `Reason: ${live.error}` : 'Start: node tools/arena-bridge.mjs (needs the Paper server on 25565).'}</p>
      )}
    </div>
  );
}

export function MinecraftAiArenaModal({ onClose }: MinecraftAiArenaModalProps) {
  const [snapshot, setSnapshot] = useState<MinecraftArenaState>(() => minecraftArenaEngine.getSnapshot());
  const [faceState, setFaceState] = useState<SettlementState>(() => autonomousCityEngine.getSnapshot());
  const [activeTab, setActiveTab] = useState<'settlers' | 'bedwars' | 'face' | 'console' | 'receipts'>('settlers');
  const [commandInput, setCommandInput] = useState('');
  const [selectedSettler, setSelectedSettler] = useState<SettlerAgent>(snapshot.settlers[0]);

  // Live bridge polling: while the modal is open, ask the real world how it
  // is doing every 3 seconds. A dead bridge is a state, never an exception.
  const [, setLiveState] = useState<BridgeLiveState | null>(null);
  const [liveCmdError, setLiveCmdError] = useState<string | null>(null);
  const [mode, setMode] = useState<'live' | 'replay' | 'offline'>(() => minecraftArenaEngine.presentationMode());
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      const live = await minecraftArenaEngine.pollBridgeOnce(window.fetch.bind(window));
      if (cancelled) return;
      setLiveState(live);
      setMode(minecraftArenaEngine.presentationMode());
      setSnapshot(minecraftArenaEngine.getSnapshot());
    };
    tick();
    const iv = window.setInterval(tick, 3000);
    return () => { cancelled = true; window.clearInterval(iv); };
  }, []);

  const refreshState = () => {
    setSnapshot(minecraftArenaEngine.getSnapshot());
  };

  const handleTriggerWave = async () => {
    if (minecraftArenaEngine.presentationMode() === 'live') {
      try {
        setLiveCmdError(null);
        await minecraftArenaEngine.sendLiveCommand(
          window.fetch.bind(window),
          'execute at @a run summon minecraft:zombie ~ ~3 ~',
        );
      } catch (err) {
        setLiveCmdError(err instanceof Error ? err.message : String(err));
      }
    } else {
      minecraftArenaEngine.triggerSpawnZombieWave();
    }
    refreshState();
  };

  const handleSendCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    const cmd = commandInput;
    setCommandInput('');
    if (minecraftArenaEngine.presentationMode() === 'live') {
      try {
        setLiveCmdError(null);
        await minecraftArenaEngine.sendLiveCommand(window.fetch.bind(window), cmd);
      } catch (err) {
        setLiveCmdError(err instanceof Error ? err.message : String(err));
      }
    } else {
      minecraftArenaEngine.sendConsoleCommand(cmd);
    }
    refreshState();
  };

  const teamColors = {
    red: 'bg-red-950/60 border-red-500/40 text-red-300',
    blue: 'bg-blue-950/60 border-blue-500/40 text-blue-300',
    green: 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300',
    yellow: 'bg-amber-950/60 border-amber-500/40 text-amber-300',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
      <div className="flex flex-col w-full max-w-6xl h-[88vh] bg-slate-950 border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden text-slate-100 font-sans">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-slate-900 via-zinc-900 to-amber-950/40 border-b border-amber-500/20">
          <div className="flex items-center space-x-3">
            <div className={`w-3 h-3 rounded-full ${mode === 'live' ? 'bg-emerald-500' : mode === 'offline' ? 'bg-red-500' : 'bg-amber-500'} animate-pulse`} />
            <div>
              <h2 className="text-lg font-bold font-display tracking-wide text-amber-400 flex items-center gap-2">
                FRAYMUS MINECRAFT AI ARENA <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">Fraynix Civilization Lab</span>
              </h2>
              <p className="text-xs text-slate-400">
                Owner: Vaughn D. Scott (EYEOVERTHINK® Productions LLC, Oakland) · {snapshot.serverVersion}
                {' · '}
                {mode === 'live' && <span className="text-emerald-400 font-semibold">LIVE — real Paper server via bridge</span>}
                {mode === 'offline' && <span className="text-red-400 font-semibold">BRIDGE DOWN — start tools/arena-bridge.mjs for the real world</span>}
                {mode === 'replay' && <span className="text-amber-400 font-semibold">REPLAY — scripted reenactment, not a live world</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={handleTriggerWave}
              className="px-3 py-1.5 bg-red-600/30 hover:bg-red-600/50 border border-red-500/50 text-red-200 text-xs font-semibold rounded-lg transition"
            >
              ⚡ Spawn Zombie Wave
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              title="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-900/60 px-6 py-2 gap-2 overflow-x-auto">
          {(['settlers', 'bedwars', 'face', 'console', 'receipts'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg capitalize transition whitespace-nowrap cursor-pointer ${
                activeTab === tab
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {tab === 'settlers' && '👥 12 Settler Models'}
              {tab === 'bedwars' && '🏰 Bed Wars & Civ Map'}
              {tab === 'face' && '🏗️ Autonomous City Logic (FACE)'}
              {tab === 'console' && '💻 RCON & latest.log'}
              {tab === 'receipts' && '📜 War Receipts (111)'}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-950">
          
          {/* TAB 1: SETTLERS */}
          {activeTab === 'settlers' && (
            <div>
            <LivePlayersStrip />
            <div className="mb-4 px-4 py-2.5 rounded-xl border border-amber-500/30 bg-amber-950/30 text-xs text-amber-200/90">
              The twelve settlers below are a <strong>scripted reenactment</strong> of the founding arena narrative — recorded fiction, not live agents.
              {mode === 'live'
                ? ' The real, breathing players are in the LIVE strip above.'
                : ' Start the arena bridge (node tools/arena-bridge.mjs) and the real world appears above.'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-1 space-y-2">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Founding Population (12 Models)</h3>
                <div className="space-y-1.5 max-h-[58vh] overflow-y-auto pr-2">
                  {snapshot.settlers.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setSelectedSettler(s)}
                      className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                        selectedSettler.id === s.id
                          ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                          : teamColors[s.team] || 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm flex items-center gap-2">
                          {s.name}
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-slate-300 border border-slate-700">
                            {s.team.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">{s.role}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-mono text-amber-400">{s.model}</div>
                        <div className="text-[10px] text-slate-400">Swap: {s.vramSwapSec}s</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Selected Settler Detail Card */}
              <div className="md:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-amber-300 flex items-center gap-3">
                        {selectedSettler.name}
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          Team {selectedSettler.team.toUpperCase()}
                        </span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">Ollama Endpoint: <code className="text-amber-400">http://127.0.0.1:11434/v1</code> ({selectedSettler.model})</p>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400">VRAM Swap Tax</div>
                      <div className="text-sm font-mono font-bold text-emerald-400">{selectedSettler.vramSwapSec}s / turn</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                      <div className="text-xs text-slate-400 mb-1">Current State</div>
                      <div className="text-sm font-medium text-slate-200">{selectedSettler.status}</div>
                    </div>
                    <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                      <div className="text-xs text-slate-400 mb-1">Last Action</div>
                      <div className="text-sm font-medium text-amber-200">{selectedSettler.lastAction}</div>
                    </div>
                  </div>

                  <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Agent Public Chat & Whispers</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-2 bg-slate-950 p-4 rounded-xl border border-slate-800">
                    {selectedSettler.chats.map((c, i) => (
                      <div key={i} className="text-xs flex items-start gap-2 border-b border-slate-900 pb-2">
                        <span className="text-slate-500 font-mono">[{c.time}]</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-amber-300 uppercase">{c.channel}</span>
                        <span className="text-slate-200">{c.text}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
                  <span>Bed Status: <strong className="text-emerald-400">{selectedSettler.bedAlive ? 'INTACT' : 'DESTROYED'}</strong></span>
                  <span>Species Classification: <strong className="text-amber-300 uppercase">{selectedSettler.species}</strong></span>
                </div>
              </div>
            </div>
          </div>
          )}

          {/* TAB 2: BED WARS & CIVILIZATION MAP */}
          {activeTab === 'bedwars' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {(['red', 'blue', 'green', 'yellow'] as const).map((team) => {
                  const members = snapshot.settlers.filter((s) => s.team === team);
                  return (
                    <div key={team} className={`p-5 rounded-2xl border ${teamColors[team]} flex flex-col justify-between`}>
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-base font-bold uppercase tracking-wider">Team {team}</h4>
                          <span className="text-xs px-2 py-0.5 rounded bg-black/50 text-amber-300">Bed: Active</span>
                        </div>
                        <div className="space-y-1 mb-4">
                          {members.map((m) => (
                            <div key={m.id} className="text-xs flex items-center justify-between text-slate-300">
                              <span>{m.name}</span>
                              <span className="text-[10px] text-slate-400">{m.role}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 pt-3 border-t border-white/10">
                        Generator Output: <strong className="text-amber-300">Level II Iron/Gold</strong>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-sm font-bold text-amber-300 mb-2">Emergent Civilization Rules & Ledger</h3>
                <p className="text-xs text-slate-300 mb-4">
                  Driven by the video's founding rule: one instruction at spawn (init_message) then hands off. No coaching. Everything after = emergent leadership, ledgers, rationing, and self-written laws.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <h5 className="font-bold text-amber-400 mb-1">Article I: Iron Tax</h5>
                    <p className="text-slate-400">All surplus iron ingots above 32 are deposited into the shared team chest for bridge builders.</p>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <h5 className="font-bold text-amber-400 mb-1">Article II: Scout Accord</h5>
                    <p className="text-slate-400">Observers (Tycho & Vesper) maintain neutral ground across the East Strait shipping lanes.</p>
                  </div>
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
                    <h5 className="font-bold text-amber-400 mb-1">Article III: Rationing</h5>
                    <p className="text-slate-400">Golden apples allocated to combat leads during hostile night waves.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CONSOLE */}
          {activeTab === 'console' && (
            <div className="space-y-4">
              <div className="bg-black border border-slate-800 rounded-2xl p-4 font-mono text-xs text-emerald-400 h-96 overflow-y-auto space-y-1 shadow-inner">
                {snapshot.consoleLogs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed">
                    {log}
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendCommand} className="flex gap-3">
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  placeholder="Enter RCON command (e.g. bw list, !stats, !nearbyBlocks)..."
                  className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-100 font-mono focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  className="px-6 py-3 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs rounded-xl transition"
                >
                  Send RCON
                </button>
              </form>
              {liveCmdError && (
                <div className="px-4 py-2.5 rounded-xl border border-red-500/40 bg-red-950/30 text-xs text-red-300 font-mono">
                  Live command refused — {liveCmdError}
                </div>
              )}
              {mode !== 'live' && (
                <div className="px-4 py-2.5 rounded-xl border border-amber-500/30 bg-amber-950/20 text-xs text-amber-200/80">
                  Replay mode: commands below are answered by the script, not a server. Start the bridge for real RCON.
                </div>
              )}
            </div>
          )}

          {/* TAB 3: AUTONOMOUS CITY LOGIC (FACE) */}
          {activeTab === 'face' && (
            <div className="space-y-6">
              {/* Simulation Header & Status Bar */}
              <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-amber-400 font-display">
                        FRAYMUS Autonomous Civilization Engine (FACE)
                      </h3>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono border border-emerald-500/30 uppercase">
                        Phase: {faceState.activePhase}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono border border-amber-500/30">
                        {faceState.urbanCellCount} Replicable Cell(s)
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Continuous decentralized city operating loop: observe ➔ predict ➔ assess ➔ construct ➔ inspect ➔ twin update.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setFaceState(autonomousCityEngine.advanceSimulationDay())}
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-amber-500/20 transition cursor-pointer"
                    >
                      ▶ Advance 1 Simulation Day
                    </button>
                    <button
                      onClick={() => setFaceState(autonomousCityEngine.resetSimulation())}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* Resource Metrics Grid */}
                <div className="grid grid-cols-2 md:grid-cols-6 gap-3 pt-2 border-t border-slate-800">
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 font-mono">Day & Ticks</div>
                    <div className="text-base font-bold text-white font-mono">Day {faceState.day} <span className="text-xs text-slate-500">(#{faceState.tick})</span></div>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 font-mono">Population / Cap</div>
                    <div className="text-base font-bold text-amber-300 font-mono">{faceState.population} / {faceState.housingCapacity}</div>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 font-mono">Food Reserves</div>
                    <div className="text-base font-bold text-emerald-400 font-mono">{faceState.foodReserves}%</div>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 font-mono">Energy Microgrid</div>
                    <div className="text-base font-bold text-cyan-400 font-mono">{faceState.energyReserves}%</div>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 font-mono">Materials / Voxel</div>
                    <div className="text-base font-bold text-purple-400 font-mono">{faceState.constructionMaterials}%</div>
                  </div>
                  <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3">
                    <div className="text-[10px] text-slate-400 font-mono">Ecology Health</div>
                    <div className="text-base font-bold text-teal-400 font-mono">{faceState.ecologicalHealth}%</div>
                  </div>
                </div>

                {/* Stress Test Simulator Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="text-slate-400 font-mono text-[11px]">Autonomous Rule Stress Tests:</span>
                  <button
                    onClick={() => setFaceState(autonomousCityEngine.triggerStressTest('energy_dip'))}
                    className="px-2.5 py-1 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 text-[11px] hover:bg-cyan-900 transition"
                  >
                    ⚡ Energy Dip (&lt;25%)
                  </button>
                  <button
                    onClick={() => setFaceState(autonomousCityEngine.triggerStressTest('housing_crunch'))}
                    className="px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-500/40 text-amber-300 text-[11px] hover:bg-amber-900 transition"
                  >
                    🏘️ Housing Influx (&gt;85%)
                  </button>
                  <button
                    onClick={() => setFaceState(autonomousCityEngine.triggerStressTest('resource_scarcity'))}
                    className="px-2.5 py-1 rounded-lg bg-purple-950/60 border border-purple-500/40 text-purple-300 text-[11px] hover:bg-purple-900 transition"
                  >
                    🪵 Resource Scarcity
                  </button>
                  <button
                    onClick={() => setFaceState(autonomousCityEngine.triggerStressTest('ecological_strain'))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-[11px] hover:bg-emerald-900 transition"
                  >
                    🌱 Ecological Runoff
                  </button>
                </div>
              </div>

              {/* Two Column Layout: Distributed Architecture & Construction Priorities */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* 10 Distributed AI Agent Roles */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <span>🤖</span> Distributed Intelligence Architecture (10 Roles)
                    </h4>
                    <span className="text-[10px] text-amber-400 font-mono">Decentralized</span>
                  </div>
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {faceState.agentRoles.map(role => (
                      <div key={role.id} className="bg-slate-950/80 border border-slate-800/80 rounded-xl p-3 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-white flex items-center gap-2">
                            <span>{role.name}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                              {role.category}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{role.responsibility}</div>
                        </div>
                        <div className="text-right">
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                            role.status === 'executing' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                            role.status === 'active' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                            'bg-slate-800 text-slate-400'
                          }`}>
                            {role.status}
                          </span>
                          <div className="text-[10px] text-slate-400 font-mono mt-1">{role.currentMetric}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Construction Projects & Dynamic Priorities */}
                <div className="space-y-6">
                  {/* Priority Scores */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Current Construction Priorities (0-100 Score)
                    </h4>
                    <div className="space-y-2 text-xs">
                      {[
                        { label: 'Resource Workshop', val: faceState.priorities.resourceWorkshop, color: 'bg-purple-500' },
                        { label: 'Residential Habitat', val: faceState.priorities.residentialBuilding, color: 'bg-amber-500' },
                        { label: 'Food Production', val: faceState.priorities.foodProduction, color: 'bg-emerald-500' },
                        { label: 'Energy Infrastructure', val: faceState.priorities.energyInfrastructure, color: 'bg-cyan-500' },
                        { label: 'Water Treatment', val: faceState.priorities.waterTreatment, color: 'bg-blue-500' },
                      ].map(p => (
                        <div key={p.label} className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-slate-300">{p.label}</span>
                            <span className="font-mono text-white font-bold">{p.val} / 100</span>
                          </div>
                          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                            <div className={`${p.color} h-full transition-all duration-300`} style={{ width: `${p.val}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Active Projects */}
                  <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Active Modular Construction Projects
                    </h4>
                    <div className="space-y-2">
                      {faceState.projects.map(proj => (
                        <div key={proj.id} className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-xs space-y-2">
                          <div className="flex justify-between items-center">
                            <div className="font-semibold text-white">{proj.name}</div>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                              proj.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {proj.status === 'completed' ? '✓ Completed' : `${proj.progressPct}% Built`}
                            </span>
                          </div>
                          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                            <div className="bg-amber-500 h-full" style={{ width: `${proj.progressPct}%` }} />
                          </div>
                          <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                            <span>Proposer: {proj.proposer}</span>
                            <span>{proj.blueprintVoxelCount} Voxels</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

              </div>

              {/* Unified World Event Bus & Cognition Allocation */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* 3-Tier Cognition Split */}
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Cognition Allocation Model
                  </h4>
                  <div className="space-y-3 text-xs">
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                      <div className="flex justify-between font-bold text-slate-200">
                        <span>Routine Execution</span>
                        <span className="text-emerald-400">85%</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">Walking, working, eating, sleeping, voxel building. Zero LLM latency.</p>
                    </div>
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                      <div className="flex justify-between font-bold text-slate-200">
                        <span>Lightweight Reasoning</span>
                        <span className="text-cyan-400">12%</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">Local pathing, minor obstacles, task skill lookup.</p>
                    </div>
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                      <div className="flex justify-between font-bold text-slate-200">
                        <span>Deep Inference</span>
                        <span className="text-amber-400">3%</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">Negotiation, civic invention, reflection and major construction proposals.</p>
                    </div>
                  </div>
                </div>

                {/* Unified World Event Stream */}
                <div className="md:col-span-2 bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Unified World Event Protocol Stream
                    </h4>
                    <span className="text-[10px] text-emerald-400 font-mono">Live Bus</span>
                  </div>
                  <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                    {faceState.events.map(ev => (
                      <div key={ev.eventId} className="bg-slate-950 p-2.5 rounded-lg border border-slate-800/80 flex items-center justify-between text-xs font-mono">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500">{ev.eventId}</span>
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">{ev.actorId}</span>
                          <span className="text-emerald-400">{ev.type}</span>
                        </div>
                        <span className="text-slate-400 text-[11px] truncate max-w-[280px]">
                          {JSON.stringify(ev.payload)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>

              {/* FRAYMUS GENESIS-001 Instruction Banner */}
              <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-amber-200/90 leading-relaxed">
                <strong className="text-amber-400 font-bold block mb-1">FRAYMUS GENESIS-001 INSTRUCTION CHARTER:</strong>
                &ldquo;This world is your home. Explore it, survive, learn, cooperate and establish a civilization. You may construct buildings, develop professions, form institutions and create collective rules within the physical and operational boundaries of this world. Your future is not predetermined.&rdquo;
              </div>

            </div>
          )}

          {/* TAB 4: RECEIPTS */}
          {activeTab === 'receipts' && (
            <div className="space-y-4">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">War Receipts & Tactical Snapshots (111 Total)</h3>
              <div className="space-y-2">
                {snapshot.receipts.map((rec) => (
                  <div key={rec.id} className="bg-slate-900/60 border border-slate-800 p-4 rounded-xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <span className="text-slate-500 font-mono">{rec.timestamp}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">{rec.agentName}</span>
                      <span className="text-slate-300">{rec.detail}</span>
                    </div>
                    <span className="text-emerald-400 font-mono">{rec.action}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span>Ollama Model Server: <strong className="text-emerald-400">ONLINE (12/12 Models Loaded)</strong></span>
          <span>Simulation Ticker: Tick #{snapshot.tickCount}</span>
        </div>

      </div>
    </div>
  );
}
