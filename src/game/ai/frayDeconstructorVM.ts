// FrayDeconstructorVM — High-to-Low Re-Deconstructor & Linear Memory VM
// Author: Vaughn Scott (Eyeoverthink Productions LLC) | Lane: 🧭 Meridian
// High-to-Low Re-Deconstructor: Vision/Shading Tracer + Affect Equation + Opcode/Memory Streamer
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node:test`.

export const OPCODES = Object.freeze({
  NOP:          0x00,
  SPAWN_PROXY:  0x01, // [op, actorId, x_q8, y_q8, z_q8]
  SET_POSE:     0x10, // [op, actorId, yaw_q8, pitch_q8, roll_q8]
  SET_MORPH:    0x11, // [op, actorId, morphIdx, weight_i8]   (Pi Expression Studio)
  SET_VISEME:   0x12, // [op, actorId, visemeId, weight_i8]   (Pi Lip Sync Studio)
  BLEND_MOTION: 0x13, // [op, actorId, clipA, clipB, alpha_u8](Pi Motion Blender)
  SET_SHADER:   0x20, // [op, actorId, mode_u8, bands_u8, contrast_u8, pixel_u8] (ASCII / Toon)
  AFFECT_PULSE: 0x30, // [op, actorId, g0..g7 packed int16]   (Babel Ternary Intent)
  COMEDY_HOLD:  0x31, // [op, actorId, frames_u16_hi, frames_u16_lo] (Deadpan / double-take beat)
  CAM_CUT:      0x40, // [op, shotType_u8, targetActorId, fov_u8]
  EMIT_SYNC:    0xFE, // Frame boundary + SHA/state checkpoint
  HALT:         0xFF
});

export const ACTOR_STRIDE = 64;

export interface TraceKeypoint {
  mag: number;
  x: number;
  y: number;
  luma: number;
}

export interface FrameMetricsResult {
  meanLuma: number;
  contrastStd: number;
  edgeDensity: number;
  lightDir2D: [number, number];
  recommendedToonBands: number;
  keypoints: TraceKeypoint[];
  asciiMatrix8x8: string;
}

export interface VerbalBeatCompileOptions {
  frame: number;
  actorId?: number;
  utterance?: string;
  ternaryGates?: [number, number, number, number, number, number, number, number];
  style?: { mode: number; bands: number; contrast: number; pixelSize: number };
  comedyPauseFrames?: number;
}

export interface TraceLogEntry {
  pcHex: string;
  memHex: string;
  opcodeHex: string;
  operands: number[];
  comment: string;
}

export class FrayLinearMemoryVM {
  maxActors: number;
  buffer: ArrayBuffer;
  u8: Uint8Array;
  i8: Int8Array;
  f32: Float32Array;
  bytecode: number[];
  traceLog: TraceLogEntry[];

  constructor(maxActors = 16) {
    this.maxActors = maxActors;
    this.buffer = new ArrayBuffer(maxActors * ACTOR_STRIDE);
    this.u8 = new Uint8Array(this.buffer);
    this.i8 = new Int8Array(this.buffer);
    this.f32 = new Float32Array(this.buffer);
    this.bytecode = [];
    this.traceLog = [];
  }

  addrOf(actorId: number, offset = 0): number {
    if (actorId < 0 || actorId >= this.maxActors) {
      throw new RangeError(`Actor slot ${actorId} out of bounds`);
    }
    return actorId * ACTOR_STRIDE + offset;
  }

  // 1. OpenCV-Style Grayscale / Sobel Gradient / Shading & Contour Feature Tracer
  extractFrameMetrics(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number, gridCells = 8): FrameMetricsResult {
    const luma = new Float32Array(width * height);
    let sumL = 0;
    let sumL2 = 0;

    for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
      const y = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
      luma[i] = y;
      sumL += y;
      sumL2 += y * y;
    }

    const n = luma.length || 1;
    const meanLuma = sumL / n;
    const stdContrast = Math.sqrt(Math.max(0, sumL2 / n - meanLuma * meanLuma));

    let gradXSum = 0;
    let gradYSum = 0;
    let edgeCount = 0;
    const cellBest: TraceKeypoint[] = Array.from({ length: gridCells * gridCells }, () => ({
      mag: 0,
      x: 0,
      y: 0,
      luma: 0,
    }));

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = y * width + x;
        const gx =
          -luma[idx - width - 1] + luma[idx - width + 1] +
          -2 * luma[idx - 1]     + 2 * luma[idx + 1] +
          -luma[idx + width - 1] + luma[idx + width + 1];
        const gy =
          -luma[idx - width - 1] - 2 * luma[idx - width] - luma[idx - width + 1] +
           luma[idx + width - 1] + 2 * luma[idx + width] + luma[idx + width + 1];
        const mag = Math.hypot(gx, gy);

        if (mag > 0.22) {
          gradXSum += gx;
          gradYSum += gy;
          edgeCount++;
          const cx = Math.min(gridCells - 1, Math.floor((x / width) * gridCells));
          const cy = Math.min(gridCells - 1, Math.floor((y / height) * gridCells));
          const bucket = cellBest[cy * gridCells + cx];
          if (mag > bucket.mag) {
            bucket.mag = Number(mag.toFixed(4));
            bucket.x = Number((x / width).toFixed(4));
            bucket.y = Number((y / height).toFixed(4));
            bucket.luma = Number(luma[idx].toFixed(4));
          }
        }
      }
    }

    const keypoints = cellBest.filter((b) => b.mag > 0);
    const asciiRamp = ' .:-=+*#%@';
    const asciiPreview = cellBest
      .map((b, i) => {
        const ch = asciiRamp[Math.min(9, Math.floor(b.luma * 10))];
        return i % gridCells === gridCells - 1 ? ch + '\n' : ch;
      })
      .join('');

    return {
      meanLuma: Number(meanLuma.toFixed(4)),
      contrastStd: Number(stdContrast.toFixed(4)),
      edgeDensity: Number((edgeCount / n).toFixed(4)),
      lightDir2D: [
        Number((gradXSum / (edgeCount || 1)).toFixed(4)),
        Number((gradYSum / (edgeCount || 1)).toFixed(4)),
      ],
      recommendedToonBands: stdContrast > 0.28 ? 3 : 4,
      keypoints,
      asciiMatrix8x8: asciiPreview,
    };
  }

  // 2. Verbal Beat -> Mathematical Affect -> Low-Level Opcode & Memory Emitter
  compileVerbalBeat({
    frame,
    actorId = 0,
    utterance = '',
    ternaryGates = [0, 0, 0, 0, 0, 0, 0, 0],
    style = { mode: 1, bands: 3, contrast: 6, pixelSize: 6 },
    comedyPauseFrames = 0,
  }: VerbalBeatCompileOptions) {
    const base = this.addrOf(actorId);

    let packedGates = 0;
    for (let g = 0; g < 8; g++) {
      const trit = Math.max(-1, Math.min(1, ternaryGates[g] | 0));
      this.i8[base + 0x34 + g] = trit;
      packedGates |= ((trit + 1) & 0b11) << (g * 2);
    }
    this.emit(
      OPCODES.AFFECT_PULSE,
      [actorId, (packedGates >> 8) & 0xff, packedGates & 0xff],
      base + 0x34,
      `affect=${JSON.stringify(ternaryGates)}`
    );

    const [depth, urgency, subtext, warmth, adversarial] = ternaryGates;
    const morphWeights = [
      Math.max(-127, Math.min(127, urgency * 70 + adversarial * 45)),
      Math.max(-127, Math.min(127, warmth * 90 - subtext * 50)),
      Math.max(-127, Math.min(127, subtext * 85)),
      Math.max(-127, Math.min(127, depth * 40 + urgency * 60)),
    ];
    morphWeights.forEach((w, idx) => {
      this.i8[base + 0x18 + idx] = w;
      this.emit(OPCODES.SET_MORPH, [actorId, idx, w & 0xff], base + 0x18 + idx, `morph[${idx}]=${w}`);
    });

    const visemeMap: Record<string, number> = { a: 1, e: 2, i: 3, o: 4, u: 5, m: 6, b: 6, p: 6, f: 7, v: 7 };
    const clean = utterance.toLowerCase();
    for (let i = 0; i < Math.min(clean.length, 12); i++) {
      const vId = visemeMap[clean[i]] || 0;
      const weight = vId === 0 ? 40 : 220;
      this.u8[base + 0x28 + i] = weight;
      this.emit(OPCODES.SET_VISEME, [actorId, vId, weight], base + 0x28 + i, `char='${clean[i]}'->viseme[${vId}]`);
    }

    this.u8[base + 0x3C] = style.mode & 0xff;
    this.u8[base + 0x3D] = style.bands & 0xff;
    this.u8[base + 0x3E] = style.pixelSize & 0xff;
    this.u8[base + 0x3F] = style.contrast & 0xff;
    this.emit(
      OPCODES.SET_SHADER,
      [actorId, style.mode, style.bands, style.contrast, style.pixelSize],
      base + 0x3C,
      'shader_regs'
    );

    if (comedyPauseFrames > 0) {
      this.emit(
        OPCODES.COMEDY_HOLD,
        [actorId, (comedyPauseFrames >> 8) & 0xff, comedyPauseFrames & 0xff],
        base,
        `hold=${comedyPauseFrames}f`
      );
    }

    this.emit(OPCODES.EMIT_SYNC, [frame & 0xff], base, `sync_frame=${frame}`);
  }

  emit(opcode: number, operands: number[], memAddr: number, comment: string) {
    const pc = this.bytecode.length;
    this.bytecode.push(opcode, ...operands);
    this.traceLog.push({
      pcHex: `0x${pc.toString(16).padStart(4, '0')}`,
      memHex: `0x${memAddr.toString(16).padStart(4, '0')}`,
      opcodeHex: `0x${opcode.toString(16).padStart(2, '0')}`,
      operands,
      comment,
    });
  }

  exportTrainingPacket(promptText: string, cvMetrics: FrameMetricsResult | null = null) {
    return {
      schema: 'fraymus-deconstruct-stream/v1',
      prompt: promptText,
      cvShadingAndLandmarks: cvMetrics,
      opcodeTrace: this.traceLog,
      bytecodeUint8: Array.from(this.bytecode),
      linearMemoryHex: Buffer.from(this.buffer).toString('hex').slice(0, ACTOR_STRIDE * 2 * 2),
    };
  }
}
