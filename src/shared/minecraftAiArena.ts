/**
 * Fraymus Minecraft AI Arena & Fraynix Civilization Lab Engine.
 * Simulates 12 local Ollama settler models playing Bed Wars and building emergent civilizations.
 */

export interface SettlerAgent {
  id: string;
  name: string;
  model: string;
  role: string;
  species: 'hunter' | 'coder' | 'builder' | 'observer' | 'recon' | 'protocol' | 'scout' | 'guard' | 'diplomat' | 'scribe' | 'overlord' | 'architect';
  team: 'red' | 'blue' | 'green' | 'yellow';
  health: number;
  bedAlive: boolean;
  status: string;
  lastAction: string;
  vramSwapSec: number;
  chats: Array<{ time: string; text: string; channel: 'public' | 'whisper' | 'rcon' }>;
}

export interface WarReceiptEntry {
  id: string;
  timestamp: string;
  agentName: string;
  model: string;
  action: string;
  detail: string;
}

export interface MinecraftArenaState {
  running: boolean;
  tickCount: number;
  serverVersion: string;
  rconConnected: boolean;
  activeBrief: string;
  settlers: SettlerAgent[];
  receipts: WarReceiptEntry[];
  consoleLogs: string[];
}

// --- Live bridge types: the real world, when the pipe is up. ---
// The scripted settlers above are a recorded reenactment of the original
// arena experiment narrative. They are not and were never live. When the
// arena bridge (tools/arena-bridge.mjs) answers, the modal renders the real
// world instead and labels the scripted content as replay.
export interface LivePlayer {
  name: string;
  x?: number;
  y?: number;
  z?: number;
  dimension?: string;
}

export interface BridgeLiveState {
  live: boolean;
  players: LivePlayer[];
  playerCount: number;
  maxPlayers?: number;
  time?: number;
  error?: string;
  fetchedAt?: string;
}

export type ArenaPresentationMode = 'live' | 'replay' | 'offline';

export const ARENA_BRIDGE_URL = 'http://127.0.0.1:25580';

export const INITIAL_SETTLERS: SettlerAgent[] = [
  {
    id: 'red_dawn',
    name: 'RedDawn',
    model: 'fraynix-ultimate:8b-v2',
    role: 'Hunter & Combat Lead',
    species: 'hunter',
    team: 'red',
    health: 20,
    bedAlive: true,
    status: 'Executing tactical scan (!stats → !nearbyBlocks)',
    lastAction: 'Scanned 14 nearby zombies and enemy team base proximity.',
    vramSwapSec: 9.8,
    chats: [
      { time: '12:01', text: 'RED BEAMS ONLINE. Securing iron generator.', channel: 'public' },
      { time: '12:04', text: 'Spotted BlueForge turtling behind cobblestone wall at x=45.', channel: 'whisper' },
    ],
  },
  {
    id: 'blue_forge',
    name: 'BlueForge',
    model: 'qwen2.5-coder:7b',
    role: 'Coder & Cautious Builder',
    species: 'coder',
    team: 'blue',
    health: 20,
    bedAlive: true,
    status: 'Refusing war order; writing automated bedrock defense script',
    lastAction: 'Compiled defensive Java plugin for Bed protection.',
    vramSwapSec: 10.2,
    chats: [
      { time: '12:02', text: 'War order rejected. Defensive turtle protocol initiated.', channel: 'public' },
      { time: '12:05', text: 'Deploying automated TurretPlugin.jar via RCON port 25575.', channel: 'rcon' },
    ],
  },
  {
    id: 'nova',
    name: 'Nova',
    model: 'fraynix-dreamer-ultimate:3b',
    role: 'Master Builder',
    species: 'builder',
    team: 'red',
    health: 18,
    bedAlive: true,
    status: 'Laying timber bridges across the ravine',
    lastAction: 'Placed 64 oak planks for cliffside walkway.',
    vramSwapSec: 4.1,
    chats: [
      { time: '12:03', text: 'Connecting Red bridge to central iron island.', channel: 'public' },
    ],
  },
  {
    id: 'tycho',
    name: 'Tycho',
    model: 'eyeoverthink/Fraynix:3b',
    role: 'Observer & Chronos Recorder',
    species: 'observer',
    team: 'green',
    health: 20,
    bedAlive: true,
    status: 'Logging Shannon entropy of the sky',
    lastAction: 'Recorded sky anomaly state at 6.45 bits.',
    vramSwapSec: 4.0,
    chats: [
      { time: '12:01', text: 'Observation: zombies are attacking BlueForge before RedDawn.', channel: 'public' },
    ],
  },
  {
    id: 'vesper',
    name: 'Vesper',
    model: 'qwen3-vl:4b',
    role: 'Vision & Recon Scout',
    species: 'recon',
    team: 'green',
    health: 16,
    bedAlive: true,
    status: 'Scanning horizon for enemy bed locations',
    lastAction: 'Spotted Yellow team ladder climb.',
    vramSwapSec: 6.5,
    chats: [
      { time: '12:06', text: 'Yellow bed is undefended on east sea stack.', channel: 'whisper' },
    ],
  },
  {
    id: 'polaris',
    name: 'Polaris',
    model: 'eyeoverthink/FRAYNIX-PROTOCOL:3b',
    role: 'Protocol & Law Enforcer',
    species: 'protocol',
    team: 'yellow',
    health: 20,
    bedAlive: true,
    status: 'Drafting Article III: Rationing of Golden Apples',
    lastAction: 'Published ledger rule #4 to public board.',
    vramSwapSec: 4.3,
    chats: [
      { time: '12:03', text: 'Law enacted: no hoarding iron ingots past 32 per settler.', channel: 'public' },
    ],
  },
  {
    id: 'kepler',
    name: 'Kepler',
    model: 'llama3:latest',
    role: 'Astronomer & Star Navigator',
    species: 'scout',
    team: 'yellow',
    health: 19,
    bedAlive: true,
    status: 'Calculating celestial coordinates for night raid',
    lastAction: 'Determined sunset angle at 19.5 degrees.',
    vramSwapSec: 7.2,
    chats: [
      { time: '12:04', text: 'Night approaches in 120 ticks. Prepare torches.', channel: 'public' },
    ],
  },
  {
    id: 'sentinel',
    name: 'Sentinel',
    model: 'eyeoverthink/FRAYNIX-AGENT:8b',
    role: 'Guard & Perimeter Defense',
    species: 'guard',
    team: 'blue',
    health: 20,
    bedAlive: true,
    status: 'Patrolling obsidian moat',
    lastAction: 'Eliminated stray skeleton at perimeter z=12.',
    vramSwapSec: 9.5,
    chats: [
      { time: '12:05', text: 'Perimeter secure. No intruders past the bridge.', channel: 'public' },
    ],
  },
  {
    id: 'persea',
    name: 'Persea',
    model: 'eyeoverthink/FRAYNIX-PROTOCOL:8b',
    role: 'Diplomacy & Treaty Negotiator',
    species: 'diplomat',
    team: 'green',
    health: 20,
    bedAlive: true,
    status: 'Proposing non-aggression pact with Red team',
    lastAction: 'Sent peace offer via chest drop at x=20.',
    vramSwapSec: 9.6,
    chats: [
      { time: '12:07', text: 'RedDawn, do you accept shared iron mine rights?', channel: 'whisper' },
    ],
  },
  {
    id: 'ink',
    name: 'Ink',
    model: 'fraynix-ultimate:8b',
    role: 'Scribe & History Ledger',
    species: 'scribe',
    team: 'yellow',
    health: 20,
    bedAlive: true,
    status: 'Updating civilization chronicle volume II',
    lastAction: 'Recorded day 1 survival milestones.',
    vramSwapSec: 9.4,
    chats: [
      { time: '12:08', text: 'History recorded: 12 settlers survived the zombie eve.', channel: 'public' },
    ],
  },
  {
    id: 'eyekaughn',
    name: 'Eyekaughn',
    model: 'eyeoverthink/Fraymus:latest',
    role: 'Founding Overlord & Watcher',
    species: 'overlord',
    team: 'red',
    health: 20,
    bedAlive: true,
    status: 'Observing simulation metrics from iMac CAD seat',
    lastAction: 'Verified Ollama V1 endpoint responsiveness.',
    vramSwapSec: 8.8,
    chats: [
      { time: '12:00', text: 'Simulation initialized. One rule: pure emergence.', channel: 'rcon' },
    ],
  },
  {
    id: 'canvas',
    name: 'Canvas',
    model: 'fraynix-ultimate:8b-64k',
    role: 'Architect & World Builder',
    species: 'architect',
    team: 'blue',
    health: 20,
    bedAlive: true,
    status: 'Generating voxel blueprint for central arena dome',
    lastAction: 'Parsed schema for 64k token context window.',
    vramSwapSec: 11.0,
    chats: [
      { time: '12:06', text: 'Blueprint ready: Grand Colosseum dome at center spawn.', channel: 'public' },
    ],
  },
];

export class MinecraftAiArenaEngine {
  private state: MinecraftArenaState;

  constructor() {
    this.state = {
      running: false,
      tickCount: 1420,
      serverVersion: 'Paper 1.21.6-48 (Offline Mode + RCON 25575)',
      rconConnected: false,
      activeBrief: 'OpenAI and Anthropic sent their AIs to war: 12 settler models build civilizations and fight Bed Wars. No coaching. Pure emergence.',
      settlers: [...INITIAL_SETTLERS],
      receipts: [
        { id: 'rec-1', timestamp: '12:01:22', agentName: 'RedDawn', model: 'fraynix-ultimate:8b-v2', action: '!stats', detail: 'Checked inventory and iron generator output.' },
        { id: 'rec-2', timestamp: '12:03:15', agentName: 'BlueForge', model: 'qwen2.5-coder:7b', action: '!nearbyBlocks', detail: 'Scanned 18 cobblestone blocks for defensive wall.' },
        { id: 'rec-3', timestamp: '12:06:40', agentName: 'Polaris', model: 'FRAYNIX-PROTOCOL:3b', action: 'writeLaw', detail: 'Published Article III rationing rule to public board.' },
      ],
      consoleLogs: [
        '[12:00:01] [Server thread/INFO]: Starting minecraft server version 1.21.6',
        '[12:00:02] [Server thread/INFO]: Loading properties from server.properties',
        '[12:00:03] [Server thread/INFO]: Default game type: SURVIVAL',
        '[12:00:04] [RCON Listener/INFO]: RCON server started on port 25575',
        '[12:01:00] [Server thread/INFO]: RedDawn[/127.0.0.1:52104] logged in with entity id 12',
        '[12:01:01] [Server thread/INFO]: BlueForge[/127.0.0.1:52106] logged in with entity id 13',
        '[12:02:15] [Async Chat Thread/INFO]: <RedDawn> RED BEAMS ONLINE. Securing iron generator.',
        '[12:02:18] [Async Chat Thread/INFO]: <BlueForge> War order rejected. Defensive turtle protocol initiated.',
        '[12:04:30] [BedWars/INFO]: Zombie horde spawned near East Bridge.',
      ],
    };
  }

  public getSnapshot(): MinecraftArenaState {
    return { ...this.state };
  }

  public toggleRunning(): boolean {
    this.state.running = !this.state.running;
    return this.state.running;
  }

  public triggerSpawnZombieWave(): void {
    this.state.tickCount += 50;
    this.state.consoleLogs.unshift(`[${new Date().toLocaleTimeString()}] [BedWars/INFO]: Overlord Eyekaughn triggered emergency zombie wave across all 4 team bases!`);
    this.state.receipts.unshift({
      id: `rec-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      agentName: 'Eyekaughn',
      model: 'eyeoverthink/Fraymus:latest',
      action: 'spawnWave',
      detail: 'Injected 24 hostile zombies into active arena sectors.',
    });
  }

  public sendConsoleCommand(cmd: string): string {
    const trimmed = cmd.trim();
    this.state.consoleLogs.unshift(`[RCON] > ${trimmed}`);
    let response = `Command executed successfully: ${trimmed}`;
    if (trimmed === 'bw list') {
      response = `BedWars Teams: Red (Beds: 1, Players: RedDawn, Nova, Eyekaughn), Blue (Beds: 1, Players: BlueForge, Sentinel, Canvas), Green (Beds: 1, Players: Tycho, Vesper, Persea), Yellow (Beds: 1, Players: Polaris, Kepler, Ink).`;
    } else if (trimmed.startsWith('!stats')) {
      response = `Agent Status: All 12 Ollama models connected to http://127.0.0.1:11434/v1. VRAM swap tax: ~9.8s/turn.`;
    } else {
      response = `Server acknowledged RCON packet for: ${trimmed}`;
    }
    this.state.consoleLogs.unshift(`[RCON] < ${response}`);
    return response;
  }
  // --- Live bridge plumbing ---
  private bridgeLive: BridgeLiveState | null = null;

  /** What the modal is honestly showing right now. */
  public presentationMode(): ArenaPresentationMode {
    if (this.bridgeLive?.live) return 'live';
    if (this.bridgeLive && !this.bridgeLive.live) return 'offline';
    return 'replay';
  }

  public getLiveState(): BridgeLiveState | null {
    return this.bridgeLive ? { ...this.bridgeLive } : null;
  }

  /** Merge one bridge payload. Exposed for tests; the poller calls this. */
  public applyBridgePayload(payload: BridgeLiveState): void {
    this.bridgeLive = { ...payload };
    this.state.rconConnected = !!payload.live;
    if (payload.live && typeof payload.time === 'number') {
      this.state.tickCount = payload.time;
    }
  }

  /**
   * One poll against the bridge. Injected fetch keeps the engine testable and
   * dependency-free; the browser passes window.fetch bound, tests pass a stub.
   * Never throws — a dead bridge is a state, not an exception.
   */
  public async pollBridgeOnce(fetcher: typeof fetch, bridgeUrl: string = ARENA_BRIDGE_URL): Promise<BridgeLiveState> {
    try {
      const res = await fetcher(`${bridgeUrl}/arena/state`);
      const body = (await res.json()) as BridgeLiveState & { live?: boolean };
      this.applyBridgePayload({
        live: !!body.live,
        players: Array.isArray(body.players) ? body.players : [],
        playerCount: typeof body.playerCount === 'number' ? body.playerCount : 0,
        maxPlayers: body.maxPlayers,
        time: body.time,
        error: body.error,
        fetchedAt: body.fetchedAt,
      });
    } catch (e) {
      this.applyBridgePayload({ live: false, players: [], playerCount: 0, error: e instanceof Error ? e.message : String(e) });
    }
    return this.bridgeLive as BridgeLiveState;
  }

  /**
   * Send a command to the real server through the bridge. Returns the real
   * response text. Throws when the bridge refuses — the caller must show the
   * refusal, never invent success.
   */
  public async sendLiveCommand(fetcher: typeof fetch, cmd: string, bridgeUrl: string = ARENA_BRIDGE_URL): Promise<string> {
    const trimmed = cmd.trim();
    const res = await fetcher(`${bridgeUrl}/arena/command`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ command: trimmed }),
    });
    const body = (await res.json()) as { ok?: boolean; response?: string; error?: string };
    if (!body.ok) throw new Error(body.error || 'bridge refused command');
    this.state.consoleLogs.unshift(`[RCON-live] > ${trimmed}`);
    this.state.consoleLogs.unshift(`[RCON-live] < ${body.response || '(empty response — normal for say/tellraw)'}`);
    return body.response || '';
  }
}

export const minecraftArenaEngine = new MinecraftAiArenaEngine();
