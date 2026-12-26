#!/usr/bin/env node
// arena-bridge.mjs — the honest pipe between the browser modal and the real world.
// Loopback HTTP -> Minecraft RCON. No dependencies. The modal cannot open TCP
// sockets; this bridge can. When this bridge is down, the modal must say so.
//
//   node tools/arena-bridge.mjs [--port 25580] [--rcon-port 25575] [--rcon-password apexlocal2026]
//
// Read-only state is served to any origin (loopback-only listener, no secrets,
// no mutation). Commands go through POST /arena/command and are logged to stdout.

import http from "node:http";
import net from "node:net";

const TYPE_AUTH = 3, TYPE_COMMAND = 2;

function arg(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const HTTP_PORT = Number(arg("--port", 25580));
const RCON_HOST = arg("--rcon-host", "127.0.0.1");
const RCON_PORT = Number(arg("--rcon-port", 25575));
const RCON_PASSWORD = arg("--rcon-password", process.env.ARENA_RCON_PASSWORD || "apexlocal2026");

// The owner's rule: a short list of safe commands, controls on this computer
// only. The listener is loopback; this list is what may cross the wire into
// the living world. Reads and honest chat only — plus the exact zombie-wave
// summon the modal's button sends. Anything else is refused, not sanitized.
const SAFE_COMMANDS = [
  /^list$/,                                                    // who is online
  /^say .{1,180}$/s,                                           // honest server-attributed chat
  /^time query (daytime|gametime|day)$/,                       // clock reads
  /^data get entity [A-Za-z0-9_]{3,16}( [A-Za-z]+)?$/,         // entity state reads
  /^execute at @a run summon minecraft:zombie ~ ~[1-5] ~$/,    // the modal's wave, exactly
];

function commandAllowed(cmd) {
  return SAFE_COMMANDS.some((re) => re.test(cmd));
}

// --- dependency-free RCON client (Source RCON protocol) ---
// Same protocol implementation the apex-studio lane verified in production;
// reimplemented here so living-harbor carries zero cross-repo dependency.
function rconConnect(host, port, password) {
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host, port });
    let authed = false, nextId = 1;
    const pending = new Map();
    let buf = Buffer.alloc(0);
    const timeout = setTimeout(() => { sock.destroy(); reject(new Error("rcon connect timeout")); }, 8000);

    function send(type, payload) {
      const id = nextId++;
      const body = Buffer.concat([Buffer.from(payload, "utf8"), Buffer.from([0, 0])]);
      const head = Buffer.alloc(12);
      head.writeInt32LE(8 + body.length, 0);
      head.writeInt32LE(id, 4);
      head.writeInt32LE(type, 8);
      sock.write(Buffer.concat([head, body]));
      return id;
    }
    sock.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 14) {
        const len = buf.readInt32LE(0);
        if (buf.length < 4 + len) break;
        const id = buf.readInt32LE(4);
        const payload = buf.subarray(12, 4 + len - 2).toString("utf8");
        buf = buf.subarray(4 + len);
        if (!authed) {
          if (id === -1) { clearTimeout(timeout); sock.destroy(); reject(new Error("rcon auth refused")); return; }
          authed = true; clearTimeout(timeout);
          resolve(api);
          continue;
        }
        if (pending.has(id)) { pending.get(id)(payload); pending.delete(id); }
      }
    });
    sock.on("error", (e) => { clearTimeout(timeout); reject(e); });
    const api = {
      command(cmd, timeoutMs = 6000) {
        return new Promise((res, rej) => {
          if (!authed) return rej(new Error("not authed"));
          const id = send(TYPE_COMMAND, cmd);
          const to = setTimeout(() => { pending.delete(id); rej(new Error("command timeout: " + cmd)); }, timeoutMs);
          pending.set(id, (payload) => { clearTimeout(to); res(payload); });
        });
      },
      close() { try { sock.destroy(); } catch {} },
    };
    send(TYPE_AUTH, password);
  });
}

// --- world state through the console ---
async function worldState(conn) {
  const listRaw = await conn.command("list");
  const names = [];
  const m = listRaw.match(/online:\s*(.+)$/);
  if (m && m[1].trim()) names.push(...m[1].split(",").map((s) => s.trim()).filter(Boolean));
  const countMatch = listRaw.match(/There are (\d+) of a max of (\d+) players/);
  const players = [];
  for (const name of names.slice(0, 20)) {
    try {
      const posRaw = await conn.command(`data get entity ${name} Pos`);
      const pm = posRaw.match(/\[(-?[\d.]+)d?,\s*(-?[\d.]+)d?,\s*(-?[\d.]+)d?\]/);
      const dimRaw = await conn.command(`data get entity ${name} Dimension`);
      const dm = dimRaw.match(/"([^"]+)"\s*$/);
      if (pm) {
        players.push({ name, x: Number(pm[1]), y: Number(pm[2]), z: Number(pm[3]), dimension: dm ? dm[1] : undefined });
      } else {
        players.push({ name });
      }
    } catch {
      players.push({ name });
    }
  }
  let time;
  try {
    const timeRaw = await conn.command("time query daytime");
    const tm = timeRaw.match(/(\d+)/);
    if (tm) time = Number(tm[1]);
  } catch {}
  return {
    players,
    playerCount: countMatch ? Number(countMatch[1]) : names.length,
    maxPlayers: countMatch ? Number(countMatch[2]) : undefined,
    names,
    time,
  };
}

// --- persistent RCON session with honest reconnect ---
let conn = null;
let connecting = null;
let lastError = null;
let connectedAt = null;

async function ensureConn() {
  if (conn) return conn;
  if (connecting) return connecting;
  connecting = rconConnect(RCON_HOST, RCON_PORT, RCON_PASSWORD)
    .then((c) => { conn = c; connectedAt = new Date().toISOString(); lastError = null; connecting = null; return c; })
    .catch((e) => { lastError = e.message; connecting = null; conn = null; throw e; });
  return connecting;
}

async function withConn(fn) {
  try {
    const c = await ensureConn();
    return await fn(c);
  } catch (e) {
    if (conn) { try { conn.close(); } catch {} }
    conn = null;
    lastError = e.message;
    throw e;
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  if (url.pathname === "/arena/state" && req.method === "GET") {
    try {
      const state = await withConn(worldState);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ live: true, ...state, connectedAt, fetchedAt: new Date().toISOString() }));
    } catch (e) {
      res.writeHead(503, { "content-type": "application/json" });
      res.end(JSON.stringify({ live: false, error: String(e.message || e), fetchedAt: new Date().toISOString() }));
    }
    return;
  }

  if (url.pathname === "/arena/command" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => { body += c; if (body.length > 4096) req.destroy(); });
    req.on("end", async () => {
      try {
        const parsed = JSON.parse(body || "{}");
        const cmd = String(parsed.command || "").trim();
        if (!cmd || cmd.length > 200 || /[\r\n]/.test(cmd)) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "missing/invalid command" }));
          return;
        }
        if (!commandAllowed(cmd)) {
          console.log(`[arena-bridge] refused (not on the safe list): ${cmd}`);
          res.writeHead(403, { "content-type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "not on the safe-command list — reads, say, and the zombie wave only" }));
          return;
        }
        console.log(`[arena-bridge] command: ${cmd}`);
        const out = await withConn((c) => c.command(cmd));
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true, response: out, executedAt: new Date().toISOString() }));
      } catch (e) {
        res.writeHead(503, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
      }
    });
    return;
  }

  if (url.pathname === "/arena/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ bridge: true, rconConnected: !!conn, lastError, connectedAt }));
    return;
  }

  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
});

server.listen(HTTP_PORT, "127.0.0.1", () => {
  console.log(`[arena-bridge] loopback http on http://127.0.0.1:${HTTP_PORT} -> rcon ${RCON_HOST}:${RCON_PORT}`);
});
