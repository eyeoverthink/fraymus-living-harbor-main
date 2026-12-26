# Fraymus Harborblock City Architecture
## Unified Virtual Machine, Autonomous City Loops, Cryptographic Glue & Narrative Engine

This document defines the complete multi-layer architecture of **Harborblock City** and its ecosystem connections across **Fraymus City**, **The New Land**, **Ouroboros City**, and the **Minecraft Settlers AI Arena**.

---

## 1. Architectural Overview & System Stack

The architecture operates across six discrete, mutually reinforcing layers:

* **Layer 1 — Portable Schemas & Cryptography:** Zero-credit cross-world passports, FNV-1a hash-chained thermal receipts, and executable-free solid geometry blueprints (`fraymus-thing-v1`).
* **Layer 2 — Deterministic Virtual Machine:** A fixed-stride linear ArrayBuffer bytecode VM (`FrayLinearMemoryVM`), 7-stage generative mesh stream compiler, vision Sobel contour/luma extractor, and ternary BitNet router.
* **Layer 3 — Micro-Spatial Economics (Living City):** Zero-sum double-entry ledger, sidewalk pathfinding graphs, priority citizen minds, and 5-step self-building growth cycles (`LOOK ➔ LEARN ➔ PLAN ➔ BUILD ➔ WRITE`).
* **Layer 4 — Macro-Civilization Engine (FACE & 12 Settlers):** 10 distributed civic intelligences, 4-phase growth (genesis to regeneration), 3-tier cognition partition (85% routine / 12% lightweight / 3% deep inference), and serialized Ollama turn scheduling across local ports.
* **Layer 5 — Autonomous Broadcast Director (CH 00):** Real-time candidate evaluation, dynamic cinematography, idle HUD fade-out, and continuous lower-third captions.
* **Layer 6 — Narrative Progression & Federation ("The Ending"):** 6-beat *Keep Your Receipt* mystery arc, 14 First Street co-op renovation, offline catch-up simulation, and cross-world federation.

---

## 2. Layer 2 Deep Dive: Virtual Machine, Hex Opcodes, Memory Map & Equations

Unlike standard prompt-only agents, `src/game/ai/frayDeconstructorVM.ts`, `src/shared/generativeMeshAbstractor.ts`, and `src/game/firstStreetCore.ts` compile verbal beats, facial vision metrics, and emotional states directly into linear `ArrayBuffer` memory and deterministic bytecode.

### 2.1 FrayLinearMemoryVM Bytecode ISA (`src/game/ai/frayDeconstructorVM.ts`)

Each actor occupies a fixed `ACTOR_STRIDE = 64` bytes (`0x40` bytes) inside a contiguous `ArrayBuffer` (`maxActors = 16`, total 1024 bytes), viewed simultaneously via `Uint8Array`, `Int8Array`, and `Float32Array`.

| Hex Opcode | Mnemonic | Bytecode Format / Operands | Linear Memory Target | Exact Execution Logic |
| :--- | :--- | :--- | :--- | :--- |
| `0x00` | `NOP` | `[0x00]` | None | No-op alignment / idle cycle. |
| `0x01` | `SPAWN_PROXY` | `[0x01, actorId, x_q8, y_q8, z_q8]` | `base + 0x00` | Instantiates actor block proxy in Q8 fixed-point world coordinates. |
| `0x10` | `SET_POSE` | `[0x10, actorId, yaw_q8, pitch_q8, roll_q8]` | `base + 0x0C` | Updates actor Euler orientation in Q8 fixed-point angles. |
| `0x11` | `SET_MORPH` | `[0x11, actorId, morphIdx, weight_i8]` | `base + 0x18 + idx` | Drives Pi Expression Studio facial blendshapes (`-127` to `+127`). |
| `0x12` | `SET_VISEME` | `[0x12, actorId, visemeId, weight_u8]` | `base + 0x28 + i` | Drives Pi Lip Sync Studio phoneme mouth shapes (up to 12 chars/beat; vowels/labials map to visemes 1..7 at weight 220, rest 40). |
| `0x13` | `BLEND_MOTION` | `[0x13, actorId, clipA, clipB, alpha_u8]` | Animation mixer | Crossfades skeletal/procedural motion clips A and B by `alpha_u8 / 255`. |
| `0x20` | `SET_SHADER` | `[0x20, actorId, mode, bands, contrast, pixel]` | `base + 0x3C..0x3F` | Configures Toon / ASCII / PBR shader registers per actor (3 or 4 toon bands based on Sobel contrast). |
| `0x30` | `AFFECT_PULSE` | `[0x30, actorId, hi_u8, lo_u8]` | `base + 0x34..0x3B` | Packs 8 Babel ternary intent gates (trit in `{-1, 0, +1}`) into a 16-bit integer (2 bits per gate via `(trit + 1) & 0b11`). |
| `0x31` | `COMEDY_HOLD` | `[0x31, actorId, frames_hi, frames_lo]` | Frame timer | Injects a deadpan / double-take comedic pause for a 16-bit frame count. |
| `0x40` | `CAM_CUT` | `[0x40, shotType_u8, targetActorId, fov_u8]` | Camera rig | Cuts active virtual camera to `targetActorId` with specified shot framing and FOV. |
| `0xFE` | `EMIT_SYNC` | `[0xFE, frame_u8]` | Sync checkpoint | Marks frame boundary and emits deterministic trace/hash checkpoint (`fraymus-deconstruct-stream/v1`). |
| `0xFF` | `HALT` | `[0xFF]` | VM PC | Terminates current bytecode stream. |

### 2.2 Per-Actor 64-Byte Linear Memory Layout (`ACTOR_STRIDE = 64`)

```
0x00                 0x0B 0x0C                 0x17 0x18         0x1B 0x1C         0x27
┌─────────────────────────┬─────────────────────────┬────────────────┬────────────────┐
│ Spatial Coordinates Q8  │ Euler Orientation Q8    │ Morph Targets  │ Reserved Pad   │
│ (X, Y, Z: 12 bytes)     │ (Yaw, Pitch, Roll: 12B) │ (4 bytes, Int8)│ (12 bytes)     │
└─────────────────────────┴─────────────────────────┴────────────────┴────────────────┘
0x28                             0x33 0x34                 0x3B 0x3C         0x3F
┌─────────────────────────────────────┬─────────────────────────┬────────────────┐
│ Viseme Weights Stream               │ Ternary Affect Trits    │ Shader Regs    │
│ (12 bytes, Uint8)                   │ (8 bytes, Int8: -1,0,+1)│ (4 bytes)      │
└─────────────────────────────────────┴─────────────────────────┴────────────────┘
```

* **`0x00 .. 0x17` (24 bytes):** Spatial transform, proxy coordinates, and pose registers.
* **`0x18 .. 0x1B` (4 bytes, Int8):** Morph target weights computed from ternary gates (`[depth, urgency, subtext, warmth, adversarial]`):
  $$\text{morph}[0] = \text{clamp}(-127, 127, \text{urgency} \times 70 + \text{adversarial} \times 45)$$
  $$\text{morph}[1] = \text{clamp}(-127, 127, \text{warmth} \times 90 - \text{subtext} \times 50)$$
  $$\text{morph}[2] = \text{clamp}(-127, 127, \text{subtext} \times 85)$$
  $$\text{morph}[3] = \text{clamp}(-127, 127, \text{depth} \times 40 + \text{urgency} \times 60)$$
* **`0x28 .. 0x33` (12 bytes, Uint8):** Active utterance viseme weight sequence.
* **`0x34 .. 0x3B` (8 bytes, Int8):** Unpacked ternary intent trits ($-1, 0, +1$).
* **`0x3C .. 0x3F` (4 bytes, Uint8):** Shader control registers (`mode`, `bands`, `pixelSize`, `contrast`).

### 2.3 Vision Sobel Tracer, Stream Virtual Opcodes & Fraynix v4.5 Ternary Router

* **Sobel Contour & Shading Tracer (`extractFrameMetrics`):**
  Computes pixel luminance $Y = (0.299R + 0.587G + 0.114B) / 255$, mean luma, contrast standard deviation, $3 \times 3$ Sobel gradients $(G_x, G_y)$ with threshold magnitude $> 0.22$, dominant 2D light vector, recommended cel-shading bands ($3$ if $\sigma_{\text{contrast}} > 0.28$, else $4$), and an $8 \times 8$ ASCII luminance matrix.
* **Generative Mesh Stream Virtual Opcodes (`generativeMeshAbstractor.ts`):**
  Compiles natural-language world prompts at 30 FPS ($0.0333$s ticks) starting at virtual base address `0x7fff0000 + frameIndex * 64` across 7 pipeline stages:
  $$\text{OP\_ALLOC\_MESH\_BUFFER} \rightarrow \text{OP\_TRACE\_FACE\_CONTOUR} \rightarrow \text{OP\_COMPUTE\_SHADING\_TENSOR}$$
  $$\rightarrow \text{OP\_MAP\_EMOTION\_EQUATION } [E(v,a,d) = \text{valence} \cdot v + \text{arousal} \cdot a + \text{dominance} \cdot d]$$
  $$\rightarrow \text{OP\_EMIT\_STREAM\_PACKET} \rightarrow \text{OP\_RENDER\_3D\_AVATAR} \rightarrow \text{OP\_EXEC\_WORLD\_GEN}$$
  emitting a valid `fraymus-thing-v1` solid geometry JSON structure.
* **Fraynix v4.5 BitNet b1.58 Affective Router (`firstStreetCore.ts`):**
  Scores input text across 5 emotional gravity wells (joy, anger, fear, sadness, neutral), detects sarcasm and Plutchik opposites, quantizes the centered vector into BitNet ternary weights $W \in \{-1, 0, +1\}$, and enforces the **Dev Brooks 3-Second First Street Clarity Rule** (triggering `anti_sycophancy_clarity_check` whenever 2+ corporate buzzwords appear).

---

## 3. Layer 3 & Layer 4: Autonomous City Loops & Multi-Agent Hardware Discipline

### 3.1 Living City Double-Entry Economic & Growth Kernel (`src/game/livingCity/`)

* **Zero-Sum Double-Entry Accounting (`ledger.ts`, `types.ts`):**
  Every credit transfer has an explicit `from` and `to` account (`citizen:<id>`, `shop:<id>`, `town`, and `outside`). The sum of all balances across the entire city is strictly 0 at every tick:
  $$\sum \text{balances} \equiv 0$$
  Only `outside` can go negative when tourists or newcomers bring external savings into town.
* **Plain-English Citizen Mind (`mind.ts`):**
  Citizens evaluate decisions deterministically in strict priority order:
  1. *Storm Shelter:* Run indoors to nearest home or open shop (`WALK_RELUCTANCE.storm = 6`).
  2. *Night / Exhaustion:* Head home if `tod === 'night'` or `energy < 15`.
  3. *Employment:* Take a job at the closest reachable shop where `hasPaidOpening` confirms the till holds at least 2 hours of real wages:
     $$\text{till} \ge \text{wage} \times (\text{staff} + 1) \times 2$$
     Refusing any `quitShopId` that stiffed them earlier that day.
  4. *Urgent Needs (hunger, fun, energy):* Score reachable, affordable shops using a novelty bonus (+15 for shops opened in the last 24h), distance reluctance, price penalty, and shop level. If need $< 45$ (URGENT) and unfulfilled, emit an unmet event (`no-shop`, `too-far`, or `too-dear`) at that exact sidewalk `nodeId`.
* **5-Step Self-Building Growth Cycle (`growth.ts`):**
  * `LOOK`: Aggregate spatial `unmetAt[need][nodeId]` counts, `pricedOut` events (which more shops cannot solve), and `unpaidWages`.
  * `LEARN`: Compare current metrics against `last.before` from the previous cycle and adjust trust weights (`weights[shop | home | sidewalk | upgrade]`) based on whether the last build actually helped.
  * `PLAN & BUILD`: Spend only collected `TOWN` tax above `reserve = 20` (never printing fake treasury money) to place new homes (cost: 80), shops, upgrades, or sidewalks (cost: 30) right where needs went unmet.
  * `WRITE`: Emit a hash-chained `GrowthReceipt` (`parentHash -> hash`, starting from `'genesis'`).
* **Harborblock Bridge (`for-harborblock/adapter.ts`):**
  `cityFromHarborblock` converts `AIGraph` Pedestrian nodes into `SidewalkNode` graphs, steps the economy, and `writeBackToHarborblock` copies exact $(x, z)$, target coordinates, moods, plain-word activities, and `indoors` flags onto Harborblock's live 3D citizens.

### 3.2 FACE (FRAYMUS Autonomous Civilization Engine — `autonomousCityLogic.ts`)

* **10 Distributed Civic Roles:** Genesis AI, Planning AI, Construction AI, Energy AI, Water AI, Resource AI, Mobility AI, Ecological AI, Maintenance AI, and Governance System.
* **4 Civilization Phases:** `genesis` $\rightarrow$ `expansion` $\rightarrow$ `replication` (spawning `cell-02-estuary` once population reaches 24) $\rightarrow$ `regeneration`.
* **3-Tier Cognition Split (8 GB RTX 3070 Rule):**
  * **85% Routine Execution:** Walking, working, eating, sleeping, laying blocks from verified blueprints (zero LLM calls).
  * **12% Lightweight Reasoning:** Obstacle rerouting, path finding, and local skill selection.
  * **3% Deep Inference:** Treaty negotiation, proposals, memory reflection, and live player chat.

### 3.3 The 12 Founding Settler Lineages & Port Map (`minecraftAiArena.ts` & `HANDOFF-FOR-DEVIN.md`)

| Settler | Local Ollama Model | Civic / Arena Archetype |
| :--- | :--- | :--- |
| **RedDawn** | `fraynix-ultimate:8b-v2` | Hunter, Architect & Perimeter Lead |
| **BlueForge** | `qwen2.5-coder:7b` | Defensive Coder & Infrastructure Builder |
| **Nova** | `fraynix-dreamer-ultimate:3b` | Master Bridge & Timber Builder |
| **Tycho** | `eyeoverthink/Fraynix:3b` | Chronos Recorder & Entropy Observer |
| **Vesper** | `qwen3-vl:4b` | Vision & Horizon Recon Scout |
| **Polaris** | `eyeoverthink/FRAYNIX-PROTOCOL:3b` | Law Enforcer & Ledger Drafter |
| **Kepler** | `llama3:latest` (`llama3.1:8b`) | Astronomer & Celestial Navigator |
| **Sentinel** | `eyeoverthink/FRAYNIX-AGENT:8b` | Perimeter Guard |
| **Persea** | `eyeoverthink/FRAYNIX-PROTOCOL:8b` | Diplomacy & Treaty Negotiator |
| **Ink** | `fraynix-ultimate:8b` | Scribe & Historical Chronicler |
| **Eyekaughn** | `eyeoverthink/Fraymus:latest` | Sovereign Overlord & Cross-World Agent |
| **Canvas** | `fraynix-ultimate:8b-64k` | Long-Context Cultural Designer |

#### Local Service Port Architecture (`DESKTOP-ACTID8C`)

* `:11434` — **Ollama** local inference engine (serialized 1 model in VRAM at a time).
* `:8188` — **ComfyUI** visual rendering pipeline.
* `:4317` — **Harborblock Door** (`tools/door/server.mjs` + `turns.mjs` turn lock so chat never collides with a settler's turn).
* `:3000` — **Harborblock** live 3D web client (`SettlerChat.tsx`).
* `:5291` — **Fraymus City** open-world server (`server.mjs`).
* `:8787` — **Minecraft Settlers** town-aware chat server (`mindcraft-source/src/settlers/chat.mjs`).
* `:25580` — **Arena honesty live RCON bridge** (`tools/arena-bridge.mjs` — switches UI honestly between `'live'`, `'offline'`, and `'replay'`).

---

## 4. Layer 1: Portable Schemas & Anti-Inflation Cryptography

* **`fraymus-thing-v1` & `fraymus-blueprint-v1` (`src/shared/things.ts`):**
  Pure declarative solid geometry (`box`, `post`, `ball`, `dome`, `ring`, `gable`, `hip`, `ramp`, `poly`, `sign`; capped at `MAX_SOLIDS = 1500` and 2 MB, zero executable code) bundled with economic metadata (`shop`, `goods`, `jobs`). A shop built at 14 First Street exports via `shopToThing()` and opens immediately as a working storefront in Fraymus City.
* **`fraymus-passport-v1` (`src/shared/passport.ts`):**
  URL-safe base64 JSON carried in `#passport=` across ferry links (`localAddress` strictly validates `127.0.0.1` or `localhost` return URLs to prevent open-redirect attacks). `credits` is hardcoded to literal 0 so no world can inflate or corrupt another world's currency.
* **FNV-1a Hash-Chained Receipt Book (`src/shared/receiptPassport.ts`):**
  Carries up to `RECEIPT_LINES_MAX = 8` recent purchases ($\le 2200$ bytes) under `extras.keepYourReceipt = { v: 1, face, head, last }`. Every line updates a 32-bit FNV-1a rolling digest (`offset_basis = 0x811c9dc5`, `prime = 0x01000193`) chaining `[prev, index, shop, buyer, face, item, price, day, minute]`.
  *Story Rule in Code:* `paid: !/^brass key/i.test(r.item)` — Key #14 rides on your receipt unpaid.

---

## 5. Layer 5 & Layer 6: Narrative Logic, CH 00 Auto-Director, and "The Ending"

### 5.1 CH 00 · Living Harbor Broadcast Director (`src/shared/director.ts`)

Instead of a canned title-screen orbit, Harborblock boots onto **CH 00**, scoring live `HarborEvent` ledger entries every 500ms:
$$\text{score} = \text{priority} \times 10 + \text{motion} \times 6 + \min\left(8, \frac{|\text{amount}|}{3}\right) + 8 - \text{recencyDecay}$$
After 12s–15s of zero mouse input (`hudOpacity`), all menus fade to 0, leaving a live autonomous TV broadcast with a 72-character plain-English lower-third caption and a single **Step off the ferry** button that spawns you physically facing the exact actor or sign you were just watching.

### 5.2 The 6-Beat *Keep Your Receipt* Arc & 14 First Street Co-op Loop

1. `ferry_dusk_arrival`: You arrive at Pier 1 at dusk ($x: 0.2, z: 14.8$). Mina waves from First Street: *"Same as yesterday?"*—even though you just stepped off the boat.
2. `mina_soup_and_key`: You buy clam soup at Mina's counter. Your thermal receipt prints an extra line item you never ordered—an unpaid **Brass Key #14**—proving someone wearing your face (`cartoon_you` / *The Other You*) was already here.
3. `street_two_pis`: Outside at $(-6.2, 11.3)$, you meet 2D Cel-Shaded Cartoon Pi right as Grounded 3D Real Pi walks up from $(-10.4, 12.2)$. Neither style overwrites the other: parallel versions of the same citizen coexist on the same wet cobblestone street.
4. `unlock_14_first_street` & `basement_wall_revealed`: Using Key #14 at the vacant 14 First Street storefront unlocks the basement vault, revealing a red-string **Wall of Receipts** documenting every nocturnal purchase, duplicate key, cassette recording of your footsteps, and ink passport strip left behind by Cartoon You.
5. **Upstairs Co-op Transformation (`firstStreet.ts`):** Back at street level, the `FOR LEASE 0 / 120` sign shifts from mystery to collective construction. You, the neighbors, and your autonomous double pool credits (`vacant` $\rightarrow$ `pooling` $\rightarrow$ `leased` [240m] $\rightarrow$ `framed` [240m] $\rightarrow$ `signed` [120m] $\rightarrow$ `open`) to turn 14 First Street into a live Soup Counter, Lantern Repair, or Jingle Booth.
6. `ongoing_cat_and_mouse` & **WHILE YOU WERE GONE (`returnReceipt.ts`):** Whenever real time advances while the tab is closed ($\ge 4$ hours in `KeepYourReceiptEngine`, capped to 7 days / 10,080 minutes in `runReturnCatchup`), the town keeps living. If 14 First Street was leased before you slept, catch-up holds at "framed" for a 1–2 night absence so you physically see the 3D scaffolding before opening day, advances the Chronos sky clock (`skyMinute`), places a physical object (a brass key, a paper lantern, a folded receipt, or a synth jingle) waiting on the counter, and prints a **WHILE YOU WERE GONE** thermal arrival receipt stamped **CASH STAYS IN THE HARBOR**.

### 5.3 The Greater Picture ("The Ending")

There is no static credits roll or game-over screen. Completing the 14 First Street basement-to-opening arc transitions the world into permanent autonomous federation:
* Your co-op shop at 14 First Street exports as a `fraymus-thing-v1` artifact that trades across worlds.
* Cartoon You shifts into `ongoing_cat_and_mouse` across five First Street waypoints (`forging_receipt`, `watching_14_first`, `planting_clue`, `stalking_player`, `evading_sightline`), continuing to live one bounded evening (18:00–24:00) whenever you log off.
* Across the water via `#passport=`, the 12 Ollama settlers and hundreds of Living City residents continue earning wages, voting on Town Hall ballots, building new cells in Oakland, San Francisco, Fraymus City, and Minecraft, chatting with you through `SettlerChat`, and feeding real unscripted history back into CH 00 and your 3-Pass Realistic Render movie pipeline.
