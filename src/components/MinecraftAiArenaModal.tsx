/**
 * Fraymus Minecraft AI Arena & Civilization Lab Modal.
 * Displays the 12 Ollama settler models playing Bed Wars, live console logs, and RCON controls.
 */

import React, { useState } from 'react';
import { minecraftArenaEngine, type MinecraftArenaState, type SettlerAgent } from '../shared/minecraftAiArena';

interface MinecraftAiArenaModalProps {
  onClose: () => void;
}

export function MinecraftAiArenaModal({ onClose }: MinecraftAiArenaModalProps) {
  const [snapshot, setSnapshot] = useState<MinecraftArenaState>(() => minecraftArenaEngine.getSnapshot());
  const [activeTab, setActiveTab] = useState<'settlers' | 'bedwars' | 'console' | 'receipts'>('settlers');
  const [commandInput, setCommandInput] = useState('');
  const [selectedSettler, setSelectedSettler] = useState<SettlerAgent>(snapshot.settlers[0]);

  const refreshState = () => {
    setSnapshot(minecraftArenaEngine.getSnapshot());
  };

  const handleTriggerWave = () => {
    minecraftArenaEngine.triggerSpawnZombieWave();
    refreshState();
  };

  const handleSendCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    minecraftArenaEngine.sendConsoleCommand(commandInput);
    setCommandInput('');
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
            <div className="w-3 h-3 rounded-full bg-amber-500 animate-pulse" />
            <div>
              <h2 className="text-lg font-bold font-display tracking-wide text-amber-400 flex items-center gap-2">
                FRAYMUS MINECRAFT AI ARENA <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">Fraynix Civilization Lab</span>
              </h2>
              <p className="text-xs text-slate-400">
                Owner: Vaughn D. Scott (EYEOVERTHINK® Productions LLC, Oakland) · {snapshot.serverVersion}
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
        <div className="flex border-b border-slate-800 bg-slate-900/60 px-6 py-2 gap-2">
          {(['settlers', 'bedwars', 'console', 'receipts'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg capitalize transition ${
                activeTab === tab
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              {tab === 'settlers' && '👥 12 Settler Models'}
              {tab === 'bedwars' && '🏰 Bed Wars & Civ Map'}
              {tab === 'console' && '💻 RCON & latest.log'}
              {tab === 'receipts' && '📜 War Receipts (111)'}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-950">
          
          {/* TAB 1: SETTLERS */}
          {activeTab === 'settlers' && (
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
