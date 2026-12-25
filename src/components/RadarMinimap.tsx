import { useEffect, useRef } from 'react';
import type { RadarBlip } from '../game/types';
import { ROAD_LOOP_RADIUS } from '../game/worldLogic';
import { BRIDGE_SPEC, FROSTSPIRE_CENTER_X } from '../game/multiCityWorld';

interface RadarMinimapProps {
  playerX: number;
  playerZ: number;
  yaw: number;
  blips: RadarBlip[];
  hiddenCollected: number;
  hiddenTotal: number;
}

const RADAR_SIZE = 116;
const WORLD_RADIUS = 48;

const BLIP_COLORS: Record<RadarBlip['kind'], string> = {
  shop: '#f59e0b',
  lighthouse: '#38bdf8',
  car: '#ef4444',
  citizen: '#4ade80',
  pickup: '#a855f7',
  package: '#fef08a',
  chase: '#3b82f6',
  payphone: '#22d3ee',
  checkpoint: '#facc15',
  station: '#f43f5e',
  studio: '#34d399',
  cinema: '#fbbf24',
  theatre: '#2dd4bf',
  ferry: '#38bdf8',
  observatory: '#5eead4',
  hall: '#818cf8',
  train: '#f59e0b',
  plane: '#38bdf8',
  subway: '#f43f5e',
  tram: '#fde047',
};

/**
 * Circular GTA-style radar minimap ported from OpenRW MapRenderer:
 * - Circular stencil-clipped ocean, Harborblock Bay, Grand Strait Suspension Bridge & Frostspire Crossing
 * - Rotating North ('N') marker and heading-aligned world frame
 * - Clamped rim blips when off-range (MapRenderer::prepareBlip)
 */
export function RadarMinimap({
  playerX,
  playerZ,
  yaw,
  blips,
  hiddenCollected,
  hiddenTotal,
}: RadarMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxSize = Math.round(RADAR_SIZE * dpr);
    if (canvas.width !== pxSize || canvas.height !== pxSize) {
      canvas.width = pxSize;
      canvas.height = pxSize;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const cx = RADAR_SIZE / 2;
    const cy = RADAR_SIZE / 2;
    const radius = RADAR_SIZE / 2 - 4;
    const scale = radius / WORLD_RADIUS;

    ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    // 1. Circular clip mask (MapRenderer::draw clipToSize)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Ocean backdrop
    ctx.fillStyle = '#0c3b57';
    ctx.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    // Transform world space centered on player and rotated by camera/player yaw
    const mapAngle = -yaw;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(mapAngle);
    ctx.translate(-playerX * scale, -playerZ * scale);

    const R = ROAD_LOOP_RADIUS * scale;
    const rw = 4.2 * scale;
    const fsX = FROSTSPIRE_CENTER_X * scale;

    // --- CITY 1: Harborblock Bay (0, 0) ---
    ctx.fillStyle = '#3f6e42';
    ctx.beginPath();
    ctx.arc(0, 0, 26.2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Harborblock East Cove notch (south of bridge at z = 7.2)
    ctx.fillStyle = '#0c3b57';
    ctx.beginPath();
    ctx.arc(24.5 * scale, 7.2 * scale, 5.8 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Harborblock Ferry Pier
    ctx.fillStyle = '#b48a5a';
    ctx.fillRect(17.5 * scale, 5.5 * scale, 10.2 * scale, 3.4 * scale);

    // Harborblock Urban road loop + cross avenue
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = rw;
    ctx.strokeRect(-R, -R, R * 2, R * 2);
    ctx.beginPath();
    ctx.moveTo(-R - rw * 0.5, 0);
    ctx.lineTo(R + 3.2 * scale, 0);
    ctx.stroke();

    // Harborblock Central plaza
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, 0, 5.8 * scale, 0, Math.PI * 2);
    ctx.fill();

    // --- CITY 2: Frostspire Crossing (76, 0) ---
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(fsX, 0, 26.2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Frostspire West Ferry Cove notch
    ctx.fillStyle = '#0c3b57';
    ctx.beginPath();
    ctx.arc((FROSTSPIRE_CENTER_X - 24.5) * scale, 7.2 * scale, 5.8 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Frostspire West Ferry Pier
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect((FROSTSPIRE_CENTER_X - 27.7) * scale, 5.5 * scale, 10.2 * scale, 3.4 * scale);

    // Frostspire Road Loop + Cross Avenue
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = rw;
    ctx.strokeRect(fsX - R, -R, R * 2, R * 2);
    ctx.beginPath();
    ctx.moveTo(fsX - R - 3.2 * scale, 0);
    ctx.lineTo(fsX + R + rw * 0.5, 0);
    ctx.stroke();

    // Frostspire Clocktower Plaza
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(fsX, 0, 6.0 * scale, 0, Math.PI * 2);
    ctx.fill();

    // --- GRAND STRAIT SUSPENSION BRIDGE (x = 17..59, z = 0) ---
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(
      BRIDGE_SPEC.xStart * scale,
      -BRIDGE_SPEC.halfWidth * scale,
      (BRIDGE_SPEC.xEnd - BRIDGE_SPEC.xStart) * scale,
      BRIDGE_SPEC.halfWidth * 2 * scale,
    );
    ctx.fillStyle = '#475569';
    ctx.fillRect(
      BRIDGE_SPEC.xStart * scale,
      -(BRIDGE_SPEC.halfWidth - 0.8) * scale,
      (BRIDGE_SPEC.xEnd - BRIDGE_SPEC.xStart) * scale,
      (BRIDGE_SPEC.halfWidth - 0.8) * 2 * scale,
    );

    ctx.restore();

    // 2. Clamped radar blips (MapRenderer::prepareBlip)
    const cosA = Math.cos(mapAngle);
    const sinA = Math.sin(mapAngle);
    const maxBlipR = radius - 6;

    for (const blip of blips) {
      const dx = (blip.x - playerX) * scale;
      const dz = (blip.z - playerZ) * scale;
      let rx = dx * cosA - dz * sinA;
      let ry = dx * sinA + dz * cosA;

      const dist = Math.hypot(rx, ry);
      if (dist > maxBlipR) {
        rx = (rx / dist) * maxBlipR;
        ry = (ry / dist) * maxBlipR;
      }

      ctx.fillStyle = BLIP_COLORS[blip.kind];
      ctx.strokeStyle = '#090e17';
      ctx.lineWidth = 1.2;

      if (blip.kind === 'package' || blip.kind === 'ferry') {
        const size = blip.kind === 'ferry' ? 4.0 : 3.6;
        ctx.beginPath();
        ctx.moveTo(cx + rx, cy + ry - size);
        ctx.lineTo(cx + rx + size, cy + ry);
        ctx.lineTo(cx + rx, cy + ry + size);
        ctx.lineTo(cx + rx - size, cy + ry);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'chase') {
        ctx.fillStyle = '#3b82f6';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx + rx, cy + ry, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'payphone' || blip.kind === 'hall') {
        ctx.fillStyle = BLIP_COLORS[blip.kind];
        ctx.strokeStyle = '#090e17';
        ctx.lineWidth = 1.4;
        ctx.fillRect(cx + rx - 3.2, cy + ry - 3.2, 6.4, 6.4);
        ctx.strokeRect(cx + rx - 3.2, cy + ry - 3.2, 6.4, 6.4);
      } else if (blip.kind === 'checkpoint' || blip.kind === 'observatory') {
        ctx.fillStyle = BLIP_COLORS[blip.kind];
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx + rx, cy + ry, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'train') {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.fillRect(cx + rx - 4.5, cy + ry - 2.3, 9.0, 4.6);
        ctx.strokeRect(cx + rx - 4.5, cy + ry - 2.3, 9.0, 4.6);
      } else if (blip.kind === 'plane') {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + rx, cy + ry - 4.8);
        ctx.lineTo(cx + rx + 4.4, cy + ry + 3.6);
        ctx.lineTo(cx + rx, cy + ry + 1.4);
        ctx.lineTo(cx + rx - 4.4, cy + ry + 3.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'subway' || blip.kind === 'tram') {
        ctx.fillStyle = BLIP_COLORS[blip.kind];
        ctx.strokeStyle = '#090e17';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(cx + rx, cy + ry, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const dotR = blip.kind === 'lighthouse' || blip.kind === 'shop' ? 3.0 : 2.2;
        ctx.beginPath();
        ctx.arc(cx + rx, cy + ry, dotR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 3. Player center directional chevron
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090e17';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5.5);
    ctx.lineTo(cx + 4.2, cy + 4.2);
    ctx.lineTo(cx, cy + 1.8);
    ctx.lineTo(cx - 4.2, cy + 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore(); // end clip

    // 4. Outer radar ring bezel
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Rotating North ('N') marker on bezel rim
    const northX = cx + Math.sin(-mapAngle) * (radius - 1);
    const northY = cy - Math.cos(-mapAngle) * (radius - 1);
    ctx.fillStyle = '#0e1522';
    ctx.beginPath();
    ctx.arc(northX, northY, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', northX, northY + 0.5);

    ctx.restore();
  }, [playerX, playerZ, yaw, blips]);

  return (
    <div
      className="fixed top-[102px] left-3 sm:left-4 z-10 pointer-events-none hidden sm:flex [@media(max-height:560px)]:hidden flex-col items-center gap-1"
      data-testid="radar-minimap"
    >
      <div className="pointer-events-none rounded-full bg-[#0e1522]/90 p-1 shadow-xl border border-white/14">
        <canvas
          ref={canvasRef}
          style={{ width: RADAR_SIZE, height: RADAR_SIZE }}
          className="block rounded-full"
          aria-label="City radar minimap"
        />
      </div>
      <div className="bg-[#0e1522]/90 border border-white/12 rounded-lg px-2 py-0.5 text-[10px] font-mono-num text-amber-300 shadow">
        Packages {hiddenCollected}/{hiddenTotal}
      </div>
    </div>
  );
}
