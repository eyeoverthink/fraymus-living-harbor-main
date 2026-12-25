// Harborblock Public Access TV — Live Home Screen Broadcast Channel System
// Lets visitors tune across live 3D city locations, city-produced activities, and follow any
// turning-20 persona's trackable schedule before stepping into the world.
// Pure deterministic TypeScript (zero DOM/Three.js deps) for native Node 22 `node:test`.

import type { LivingPersona, PersonaLifeSnapshot, PersonaSlug } from './personaLifeEngine.ts';

export type HomeTvChannelNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface HomeTvChannelSpec {
  channel: HomeTvChannelNumber;
  code: string;
  name: string;
  programTitle: string;
  tagline: string;
  district: string;
  cameraPos: { x: number; y: number; z: number };
  lookAt: { x: number; y: number; z: number };
  orbitRadius: number;
  orbitSpeed: number;
  followsPersona?: boolean;
}

export const HOME_TV_CHANNELS: readonly HomeTvChannelSpec[] = [
  // CH 00 is the default landing: the director picks focal events from the ledger and
  // DioramaEngine.focusCamera frames them. This pose is only the fallback before the first shot.
  {
    channel: 0,
    code: 'CH 00',
    name: 'Living Harbor',
    programTitle: 'Living Harbor · Whatever Is Happening Now',
    tagline: 'No orbit, no script. The camera goes where the harbor is busy.',
    district: 'Harborblock, live',
    cameraPos: { x: 30.5, y: 7.4, z: 15.5 },
    lookAt: { x: 22.6, y: 2.0, z: 5.2 },
    orbitRadius: 2.0,
    orbitSpeed: 0.12,
  },
  {
    channel: 0,
    code: 'CH 00',
    name: 'Living Harbor',
    programTitle: 'Chronos Harbor Auto-Director Feed',
    tagline: 'Automated cinematic focus across live ledger events, ferry arrivals, and waterfront life.',
    district: 'Living Harbor & Ferry Slip',
    cameraPos: { x: 0, y: 10, z: 25 },
    lookAt: { x: 0, y: 2, z: 0 },
    orbitRadius: 8.0,
    orbitSpeed: 0.15,
  },
  {
    channel: 1,
    code: 'CH 01',
    name: 'Harbor Live',
    programTitle: 'East Strait Bridge & Ferry Arrivals',
    tagline: 'Live coastal feed across the ferry terminal, bridge traffic, and waterfront plaza.',
    district: 'East Strait Ferry Landing',
    cameraPos: { x: 25.5, y: 8.8, z: 20.5 },
    lookAt: { x: 10.5, y: 2.8, z: -1.5 },
    orbitRadius: 6.5,
    orbitSpeed: 0.2,
  },
  {
    channel: 2,
    code: 'CH 02',
    name: 'Move-In Cam',
    programTitle: 'First Apartment & Flatpack Depot Run',
    tagline: 'Twenty-year-old residents and friends hauling birch desks, lamps, and boxes up starter loft stairs.',
    district: 'Harbor Flatpack Depot & Lofts',
    cameraPos: { x: -24.5, y: 11.2, z: -2.0 },
    lookAt: { x: -12.5, y: 2.2, z: -10.5 },
    orbitRadius: 5.0,
    orbitSpeed: 0.24,
  },
  {
    channel: 3,
    code: 'CH 03',
    name: 'Study Quad',
    programTitle: 'Between-Classes Study Circles',
    tagline: 'Polytechnic Hall & Cafe tables where classmates trade fluid dynamics, proofs, and craft critiques.',
    district: 'Polytechnic & Cafe Commons',
    cameraPos: { x: 15.5, y: 10.5, z: -24.0 },
    lookAt: { x: 4.0, y: 2.4, z: -14.0 },
    orbitRadius: 5.5,
    orbitSpeed: 0.22,
  },
  {
    channel: 4,
    code: 'CH 04',
    name: '94.1 Studio',
    programTitle: 'City-Produced Broadcasts & Radio Tower',
    tagline: 'Mateo’s rooftop dish, First Street outdoor screen, and resident-run public radio.',
    district: 'First Street Broadcast Row',
    cameraPos: { x: -24.8, y: 9.8, z: 9.6 },
    lookAt: { x: -13.2, y: 3.4, z: -2.2 },
    orbitRadius: 4.8,
    orbitSpeed: 0.26,
  },
  {
    channel: 5,
    code: 'CH 05',
    name: 'Lighthouse & Pier',
    programTitle: 'Seawall Tide Watch & Boardwalk Commons',
    tagline: 'Beacon sweep over the breakwater, evening boardwalk cinema, and shared neighborhood suppers.',
    district: 'Lighthouse Point & South Pier',
    cameraPos: { x: 25.0, y: 11.4, z: -22.5 },
    lookAt: { x: 15.8, y: 4.2, z: -13.5 },
    orbitRadius: 5.8,
    orbitSpeed: 0.19,
  },
  {
    channel: 6,
    code: 'CH 06',
    name: 'Life Tracker',
    programTitle: 'Follow a Resident’s Live Schedule',
    tagline: 'Lock the broadcast camera onto any turning-20 persona as they move between home, class, and co-op shifts.',
    district: 'Live Citizen Follow-Cam',
    cameraPos: { x: 6.0, y: 8.5, z: 12.0 },
    lookAt: { x: 0, y: 2.0, z: 0 },
    orbitRadius: 4.2,
    orbitSpeed: 0.28,
    followsPersona: true,
  },
  {
    channel: 7,
    code: 'CH 07',
    name: 'Dusk Mirror',
    programTitle: 'Parallel World · Keep Your Receipt (14 First Street)',
    tagline: 'Dusk ferry fog, Mina’s Soup Shop, Cartoon Pi, and an AI cartoon wearing your face.',
    district: '14 First Street · Dusk Mirror',
    cameraPos: { x: -1.5, y: 7.4, z: 20.2 },
    lookAt: { x: -7.6, y: 2.0, z: 7.8 },
    orbitRadius: 4.0,
    orbitSpeed: 0.21,
  },
  {
    channel: 8,
    code: 'CH 08',
    name: 'Nordic Fjord',
    programTitle: 'Screen-Saver Fjord · Lofoten Peak & Rorbu Cabins',
    tagline: 'Snow-capped peaks, glassy reflective fjord water, red rorbu cabins, and autonomous screen-saver spawn.',
    district: 'Lofoten Fjord Sanctuary',
    cameraPos: { x: -18.5, y: 9.2, z: -10.0 },
    lookAt: { x: -18.5, y: 1.5, z: -16.5 },
    orbitRadius: 5.2,
    orbitSpeed: 0.18,
  },
];

export interface ResolvedTvCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  bannerHeadline: string;
  bannerSubline: string;
  districtLabel: string;
}

export function stepTvChannel(
  current: HomeTvChannelNumber,
  delta: 1 | -1,
): HomeTvChannelNumber {
  const idx = HOME_TV_CHANNELS.findIndex((c) => c.channel === current);
  const nextIdx = (idx + delta + HOME_TV_CHANNELS.length) % HOME_TV_CHANNELS.length;
  return HOME_TV_CHANNELS[nextIdx].channel;
}

export function getHomeTvChannel(channel: HomeTvChannelNumber): HomeTvChannelSpec {
  return HOME_TV_CHANNELS.find((c) => c.channel === channel) ?? HOME_TV_CHANNELS[0];
}

export function computeTvCameraPose(
  channel: HomeTvChannelNumber,
  elapsedSec: number,
  lifeSnapshot: PersonaLifeSnapshot,
  trackedPersonaSlug: PersonaSlug,
): ResolvedTvCameraPose {
  const spec = getHomeTvChannel(channel);
  const sweep = Math.sin(elapsedSec * spec.orbitSpeed);
  const bob = Math.cos(elapsedSec * spec.orbitSpeed * 1.4) * 0.85;

  if (spec.followsPersona) {
    const tracked: LivingPersona =
      lifeSnapshot.personas.find((p) => p.slug === trackedPersonaSlug) ?? lifeSnapshot.personas[0];
    const angle = elapsedSec * spec.orbitSpeed + 0.7;
    const dist = 10.5;
    return {
      posX: tracked.worldX + Math.cos(angle) * dist,
      posY: 6.4 + bob * 0.4,
      posZ: tracked.worldZ + Math.sin(angle) * dist,
      lookX: tracked.worldX,
      lookY: 1.9,
      lookZ: tracked.worldZ,
      bannerHeadline: `${tracked.fullName} (20) · ${tracked.activeBlock.title}`,
      bannerSubline: `${tracked.activeBlock.locationName} · Feeling ${tracked.emotion.label} · Apt ${tracked.apartmentProgress}% moved in`,
      districtLabel: tracked.activeBlock.locationName,
    };
  }

  let bannerHeadline = spec.programTitle;
  let bannerSubline = spec.tagline;
  if (channel === 2 && lifeSnapshot.activeMoveIns.length > 0) {
    const m = lifeSnapshot.activeMoveIns[0];
    bannerHeadline = `Move-In Watch · ${m.personaName} (${m.apartmentProgress}% settled)`;
    bannerSubline = `Friends lending a hand with flatpack boxes · ${lifeSnapshot.commons.toolLibraryBorrows} free tool-library borrows today`;
  } else if (channel === 3 && lifeSnapshot.activeStudyGroups.length > 0) {
    const sg = lifeSnapshot.activeStudyGroups[0];
    bannerHeadline = `Study Circle Live · ${sg.topic}`;
    bannerSubline = `${sg.members.length} residents collaborating at ${sg.locationName}`;
  } else if (channel === 5) {
    const tamsin = lifeSnapshot.personas.find((p) => p.slug === 'tamsin-wrey');
    if (tamsin) {
      bannerSubline = `Tamsin Wrey: ${tamsin.activeBlock.title} · Commons Solidarity ${lifeSnapshot.commons.solidarityIndex}%`;
    }
  }

  return {
    posX: spec.cameraPos.x + sweep * spec.orbitRadius,
    posY: spec.cameraPos.y + bob,
    posZ: spec.cameraPos.z - sweep * (spec.orbitRadius * 0.55),
    lookX: spec.lookAt.x + sweep * 2.2,
    lookY: spec.lookAt.y,
    lookZ: spec.lookAt.z,
    bannerHeadline,
    bannerSubline,
    districtLabel: spec.district,
  };
}
