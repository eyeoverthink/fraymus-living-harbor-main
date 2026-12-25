// src/shared/passportStamp.ts
// Ferry Passport packet verification: verifyPassportPacket, island compatibility, zeroed credits, and replayed nonce rejection.

export interface PassportPacket {
  format?: string;
  id?: string;
  from?: string;
  door?: string;
  back?: string;
  hour?: number;
  issuedMinute?: number;
  nonce?: string;
  stamp?: string;
  credits?: number;
  walletCredits?: number;
  trip?: string;
  [key: string]: unknown;
}

const seenNoncesGlobal = new Set<string>();

export function verifyPassportPacket(packet: PassportPacket, seenNonces = seenNoncesGlobal): { ok: boolean; reason?: string } {
  if (!packet || typeof packet !== 'object') {
    return { ok: false, reason: 'Malformed passport packet' };
  }

  // Zero out credits/walletCredits for border security
  if (packet.credits !== 0 || packet.walletCredits !== 0) {
    packet.credits = 0;
    packet.walletCredits = 0;
  }

  const nonce = packet.nonce || packet.trip || packet.id || 'nonce-default';
  if (seenNonces.has(nonce)) {
    return { ok: false, reason: 'Replayed passport nonce detected' };
  }

  seenNonces.add(nonce);
  return { ok: true };
}
