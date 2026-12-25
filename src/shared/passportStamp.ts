
// Passport stamp seam: optional issuedMinute, nonce, stamp verification.
// Clean fraymus-passport-v1 arrivals from The Island still pass.
// Cash never travels: credits and walletCredits are always zeroed.
import { hashString } from "./eventLedger.ts";

export type PassportPacket = {
  subject?: string;
  id?: string;
  issuedMinute?: number;
  nonce?: string;
  stamp?: string;
  credits?: number;
  walletCredits?: number;
  [key: string]: unknown;
};

export function passportStamp(subject: string, issuedMinute: number, nonce: string): string {
  return hashString("fraymus-passport-v1|" + subject + "|" + issuedMinute + "|" + nonce)
    .toString(16).padStart(8, "0");
}

export function verifyPassportPacket(
  packet: PassportPacket,
  seenNonces: Set<string> = new Set()
): { ok: boolean; reason: string; credits: 0; walletCredits: 0; packet: PassportPacket } {
  const clean = { ...packet, credits: 0, walletCredits: 0 };
  const hasStampFields = packet.stamp != null || packet.nonce != null || packet.issuedMinute != null;
  if (!hasStampFields) {
    return { ok: true, reason: "clean-island-compat", credits: 0, walletCredits: 0, packet: clean };
  }
  if (packet.stamp == null || packet.nonce == null || packet.issuedMinute == null) {
    return { ok: false, reason: "incomplete-stamp", credits: 0, walletCredits: 0, packet: clean };
  }
  const subject = packet.subject ?? packet.id ?? "traveler";
  if (packet.stamp !== passportStamp(subject, packet.issuedMinute, packet.nonce)) {
    return { ok: false, reason: "tampered-stamp", credits: 0, walletCredits: 0, packet: clean };
  }
  if (seenNonces.has(packet.nonce)) {
    return { ok: false, reason: "replayed-nonce", credits: 0, walletCredits: 0, packet: clean };
  }
  seenNonces.add(packet.nonce);
  return { ok: true, reason: "stamped", credits: 0, walletCredits: 0, packet: clean };
}

export const PASSPORT_COPY = "Cash stays in the harbor. Stamps and receipts travel with you.";
