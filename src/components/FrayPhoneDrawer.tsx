import { useEffect, useRef, useState } from 'react';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import {
  CalendarCheck,
  Car,
  Check,
  Clapperboard,
  Compass,
  Copy,
  Heart,
  Home,
  MapPin,
  MessageCircle,
  MessageSquare,
  Radio,
  Send,
  Smartphone,
  Sparkles,
  Tv,
  Users,
  Vote,
  X,
  Zap,
} from 'lucide-react';
import type {
  ApartmentTierId,
  CastId,
  CommonwealthSnapshot,
  RadioStationId,
  SkillId,
  TvChannelId,
} from '../game/characterBible';
import type { CampaignSnapshot, UnderGridTerminal } from '../game/storyCampaign';
import type { PersonalPhoneSnapshot, RideDriverOption } from '../game/personalPhone';
import {
  PhoneFriendsView,
  PhoneInvitesView,
  PhoneMessagesView,
  PhoneRideView,
  type RideDraftDestination,
} from './PhonePersonalViews';

export type MainPhoneTab = 'messages' | 'invites' | 'friends' | 'ride' | 'city';
type CitySubTabId = 'cast' | 'social' | 'commons' | 'apps';

interface FrayPhoneDrawerProps {
  phone: PersonalPhoneSnapshot;
  clockTime: string;
  initialTab?: MainPhoneTab;
  initialThreadId?: CastId | null;
  commonwealth: CommonwealthSnapshot;
  campaign: CampaignSnapshot;
  playerCash: number;
  radioPlaying: boolean;
  onSendPhoneMessage: (friendId: CastId, text: string) => void;
  onMarkPhoneThreadRead: (friendId: CastId) => void;
  onRespondPhoneInvitation: (invitationId: string, decision: 'accepted' | 'declined') => void;
  onMeetPhoneFriend: (friendId: CastId) => void;
  onCallPhoneRide: (
    optionId: RideDriverOption['id'],
    destName: string,
    destX: number,
    destZ: number,
  ) => void;
  onCancelPhoneRide: () => void;
  onSkipPhoneRide: () => void;
  onRatePhoneRide: (rideId: string) => void;
  onTriggerBeat: () => void;
  onSimulateLoss: (castId: CastId) => void;
  onSimulateBoredom: (castId: CastId) => void;
  onAcceptBeat: () => void;
  onFocusCast: (castId: CastId) => void;
  onSetRadioStation: (stationId: RadioStationId) => void;
  onSetTvChannel: (channelId: TvChannelId) => void;
  onLaunchCommercial: (appId: string) => void;
  onVotePoll: (proposalId: string) => void;
  onClaimUbd: () => void;
  onLeaseApartment: (tierId: ApartmentTierId) => void;
  onToggleScooter: () => void;
  onHailRide: (landmarkId: string) => void;
  onTrainSkill: (skillId: SkillId) => void;
  onInteractRelationship: (castId: CastId, action: 'hangout' | 'coffee_date' | 'pep_talk') => void;
  onPublishPost: (caption: string) => void;
  onToggleLikePost: (postId: string) => void;
  onEnterUnderGrid: () => void;
  onExitUnderGrid: () => void;
  onDecryptTerminal: (id: UnderGridTerminal['id']) => void;
  onClose: () => void;
}

export function FrayPhoneDrawer({
  phone,
  clockTime,
  initialTab = 'messages',
  initialThreadId = null,
  commonwealth,
  campaign,
  playerCash,
  radioPlaying,
  onSendPhoneMessage,
  onMarkPhoneThreadRead,
  onRespondPhoneInvitation,
  onMeetPhoneFriend,
  onCallPhoneRide,
  onCancelPhoneRide,
  onSkipPhoneRide,
  onRatePhoneRide,
  onTriggerBeat,
  onSimulateLoss,
  onSimulateBoredom,
  onAcceptBeat,
  onFocusCast,
  onSetRadioStation,
  onSetTvChannel,
  onLaunchCommercial,
  onVotePoll,
  onClaimUbd,
  onLeaseApartment,
  onToggleScooter,
  onHailRide,
  onTrainSkill,
  onInteractRelationship,
  onPublishPost,
  onToggleLikePost,
  onEnterUnderGrid,
  onExitUnderGrid,
  onDecryptTerminal,
  onClose,
}: FrayPhoneDrawerProps) {
  const [mainTab, setMainTab] = useState<MainPhoneTab>(initialTab);
  const [activeThreadId, setActiveThreadId] = useState<CastId | null>(initialThreadId);
  const [prefilledRideDest, setPrefilledRideDest] = useState<RideDraftDestination | null>(null);
  const [tab, setTab] = useState<CitySubTabId>('cast');
  const [selectedCastId, setSelectedCastId] = useState<CastId>('mateo');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [postDraft, setPostDraft] = useState('');

  useEffect(() => {
    setMainTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialThreadId !== null) {
      setActiveThreadId(initialThreadId);
    }
  }, [initialThreadId]);

  const handleOpenChat = (friendId: CastId) => {
    setActiveThreadId(friendId);
    setMainTab('messages');
    onMarkPhoneThreadRead(friendId);
  };

  const handlePrefillRide = (dest: RideDraftDestination) => {
    setPrefilledRideDest(dest);
    setMainTab('ride');
  };

  const handleMeetFriendAndClose = (friendId: CastId) => {
    onMeetPhoneFriend(friendId);
    onClose();
  };

  const selectedCast =
    commonwealth.cast.find((c) => c.id === selectedCastId) ?? commonwealth.cast[0];
  const goalPct = Math.min(
    100,
    Math.round((selectedCast.goal.currentCredits / selectedCast.goal.targetCredits) * 100),
  );

  const handleCopyPrompt = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(selectedCast.turnaroundSpec.tripoPrompt);
    }
    setCopiedId(selectedCast.id);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!postDraft.trim()) return;
    onPublishPost(postDraft);
    setPostDraft('');
  };

  const drawerRef = useRef<HTMLElement>(null);
  useModalFocusTrap(true, drawerRef, onClose);

  return (
    <>
      {/* Full-Bleed 5-Angle Character Turnaround Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4 pointer-events-auto"
          data-testid="turnaround-lightbox"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="w-full max-w-5xl bg-[#0b1220] border border-white/20 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/12">
              <div>
                <div className="font-display font-bold text-base text-white">
                  {selectedCast.fullName} — 5-Angle Production Turnaround Sheet
                </div>
                <div className="text-xs text-slate-400">
                  {selectedCast.turnaroundSpec.angles.join(' · ')} · TripoSR Ready
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === selectedCast.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Copied Prompt
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy TripoSR Prompt
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Close turnaround sheet"
                  onClick={() => setLightboxOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-[#e5e7eb] p-2">
              <img
                src={selectedCast.turnaroundImageUrl}
                alt={`${selectedCast.fullName} 5-angle turnaround sheet`}
                className="w-full h-auto max-h-[68vh] object-contain rounded-lg"
              />
            </div>
            <div className="px-4 py-2.5 bg-[#0e1729] text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-amber-300">Materials:</strong>{' '}
                {selectedCast.turnaroundSpec.outfitMaterials}
              </span>
              <span>
                <strong className="text-sky-300">Signature Prop:</strong>{' '}
                {selectedCast.turnaroundSpec.signatureProp}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Pocket Smartphone Frame (Right-Docked, clean obsidian hardware bezel) */}
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="FrayPhone Personal Communicator"
        className="fixed bottom-4 sm:top-[64px] sm:bottom-[198px] right-4 z-30 w-[min(94vw,408px)] max-h-[78vh] sm:max-h-none bg-[#090f1c] border-2 border-slate-700/80 rounded-[28px] shadow-2xl flex flex-col overflow-hidden pointer-events-auto outline-none"
        data-testid="frayphone-drawer"
      >
        {/* Top Phone Hardware Speaker Notch + Live Status Bar */}
        <div className="px-4 pt-2 pb-2.5 bg-[#0f182a] border-b border-white/10 shrink-0">
          <div className="w-14 h-1 rounded-full bg-slate-700 mx-auto mb-2" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-teal-500/20 border border-teal-400/50 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4 text-teal-300" />
              </div>
              <div>
                <div className="font-display font-bold text-sm text-white leading-none flex items-center gap-2">
                  <span>Phone</span>
                  <span className="font-mono-num text-[11px] font-semibold text-teal-300">
                    {clockTime}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 font-mono-num">
                  Harbor Local · ${playerCash}
                  {phone.activeRide && phone.activeRide.phase !== 'dropped_off'
                    ? ` · Ride Active`
                    : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close Phone"
              data-testid="btn-close-frayphone"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Phone Screen Viewport */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3 dock-scroll flex flex-col min-h-0">
          {mainTab === 'messages' && (
            <PhoneMessagesView
              phone={phone}
              activeThreadId={activeThreadId}
              onSelectThread={setActiveThreadId}
              onSendMessage={onSendPhoneMessage}
              onMarkThreadRead={onMarkPhoneThreadRead}
              onMeetFriend={handleMeetFriendAndClose}
              onPrefillRideTo={handlePrefillRide}
            />
          )}

          {mainTab === 'invites' && (
            <PhoneInvitesView
              phone={phone}
              onRespondInvitation={onRespondPhoneInvitation}
              onMeetFriend={handleMeetFriendAndClose}
              onPrefillRideTo={handlePrefillRide}
            />
          )}

          {mainTab === 'friends' && (
            <PhoneFriendsView
              phone={phone}
              onOpenChat={handleOpenChat}
              onMeetFriend={handleMeetFriendAndClose}
              onPrefillRideTo={handlePrefillRide}
            />
          )}

          {mainTab === 'ride' && (
            <PhoneRideView
              phone={phone}
              playerCash={playerCash}
              prefilledDest={prefilledRideDest}
              onClearPrefill={() => setPrefilledRideDest(null)}
              onCallRide={(optId, destName, destX, destZ) => {
                onCallPhoneRide(optId, destName, destX, destZ);
                setPrefilledRideDest(null);
              }}
              onCancelRide={onCancelPhoneRide}
              onSkipRideToDropoff={onSkipPhoneRide}
              onRateRide={onRatePhoneRide}
            />
          )}

          {mainTab === 'city' && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1 bg-[#0f182a] p-1 rounded-xl border border-white/10">
                {[
                  { id: 'cast' as const, label: 'Cast' },
                  { id: 'social' as const, label: 'Feed' },
                  { id: 'commons' as const, label: 'Civic' },
                  { id: 'apps' as const, label: 'Apps' },
                ].map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    data-testid={`phone-city-subtab-${sub.id}`}
                    onClick={() => setTab(sub.id)}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      tab === sub.id
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
          {/* TAB 1: CAST BIBLE & SCREENWRITER AI */}
          {tab === 'cast' && (
            <>
              {/* Active Screenwriter AI Director Card */}
              {commonwealth.activeBeat && (
                <div
                  className="rounded-xl bg-[#131f38] border border-amber-400/45 p-3 space-y-2"
                  data-testid="screenwriter-beat-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      <Clapperboard className="w-3.5 h-3.5" />
                      Screenwriter AI · {commonwealth.activeBeat.kind.replace(/_/g, ' ')}
                    </span>
                    <button
                      type="button"
                      data-testid="btn-next-beat"
                      onClick={onTriggerBeat}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-slate-200 cursor-pointer"
                    >
                      Next Beat
                    </button>
                  </div>
                  <div className="font-display font-bold text-sm text-white leading-snug">
                    {commonwealth.activeBeat.headline}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {commonwealth.activeBeat.dmText}
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="font-mono-num text-xs font-bold text-emerald-300">
                      +${commonwealth.activeBeat.rewardCash} · +{commonwealth.activeBeat.rewardShells} Shells
                    </span>
                    {commonwealth.activeBeat.resolved ? (
                      <span className="text-[11px] font-semibold text-teal-300">
                        Beat Completed
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid="btn-accept-beat"
                        onClick={onAcceptBeat}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Accept Beat
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 10-Cast Selector Strip */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Cast Bible ({commonwealth.cast.length} Named Citizens)
                  </span>
                  <span className="text-[10px] text-teal-300">10,000 CR Race</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {commonwealth.cast.map((c) => {
                    const active = c.id === selectedCast.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        data-testid={`cast-chip-${c.id}`}
                        onClick={() => setSelectedCastId(c.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-100 text-slate-950 border-white'
                            : 'bg-[#121c30] text-slate-200 border-white/10 hover:border-white/30'
                        }`}
                      >
                        {c.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Character 5-Angle Turnaround Sheet & Telemetry */}
              <div
                className="rounded-xl bg-[#111b2f] border border-white/12 overflow-hidden"
                data-testid="cast-sheet-detail"
              >
                <div className="relative bg-[#d9dde3] cursor-pointer" onClick={() => setLightboxOpen(true)}>
                  <img
                    src={selectedCast.turnaroundImageUrl}
                    alt={`${selectedCast.fullName} multi-angle turnaround`}
                    className="w-full aspect-video object-cover"
                  />
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-950/85 text-[10px] font-semibold text-white">
                      0° · 45° · 90° · 180° · Bust
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-500 text-[10px] font-bold text-slate-950">
                      Zoom Sheet
                    </span>
                  </div>
                </div>

                <div className="p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display font-bold text-base text-white leading-tight">
                        {selectedCast.fullName}
                      </div>
                      <div className="text-xs text-slate-300">
                        {selectedCast.role} ·{' '}
                        <span className="text-sky-300">
                          {selectedCast.homeCity === 'frostspire' ? 'Frostspire' : 'Harborblock'}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onFocusCast(selectedCast.id)}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <MapPin className="w-3 h-3" />
                      Spot 3D
                    </button>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{selectedCast.backstory}</p>

                  {/* 10,000 CR Hustle Goal Progress */}
                  <div className="rounded-lg bg-[#0b1220] p-2.5 border border-white/8">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-200 truncate">
                        {selectedCast.goal.dreamTitle}
                      </span>
                      <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                        {Math.round(selectedCast.goal.currentCredits)} / 10,000 CR
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 rounded-full"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Agent Psychology Meters (Anti-Sandbagging & Tilt Protection) */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[#0b1220] p-2 border border-white/8">
                      <div className="text-[10px] text-slate-400">Meta Aware</div>
                      <div className="font-mono-num text-xs font-bold text-purple-300">
                        {Math.round(selectedCast.metaAwareness * 100)}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#0b1220] p-2 border border-white/8">
                      <div className="text-[10px] text-slate-400">Tilt / Losses</div>
                      <div className="font-mono-num text-xs font-bold text-rose-300">
                        {Math.round(selectedCast.tiltLevel * 100)}% · {selectedCast.consecutiveLosses}L
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#0b1220] p-2 border border-white/8">
                      <div className="text-[10px] text-slate-400">Boredom</div>
                      <div className="font-mono-num text-xs font-bold text-amber-300">
                        {Math.round(selectedCast.boredomLevel * 100)}%
                      </div>
                    </div>
                  </div>

                  {/* Live Screenwriter Psychology Triggers + Copy Prompt */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      data-testid="btn-sim-loss"
                      onClick={() => onSimulateLoss(selectedCast.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Sim Loss (Underdog Arc)
                    </button>
                    <button
                      type="button"
                      data-testid="btn-sim-boredom"
                      onClick={() => onSimulateBoredom(selectedCast.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-purple-200 text-[11px] font-semibold cursor-pointer"
                    >
                      Spike Boredom (Heist)
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === selectedCast.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          TripoSR Prompt
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: FRAMEFEED, COMMONSCHAT DMS & RELATIONSHIPS */}
          {tab === 'social' && (
            <>
              {/* Relationship Actions for Selected Cast Member */}
              <div className="rounded-xl bg-[#111b2f] border border-white/12 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display font-bold text-sm text-white">
                      {selectedCast.fullName}
                    </div>
                    <div className="text-[11px] text-teal-300">
                      {selectedCast.relationshipTier} · Affinity {selectedCast.affinityWithPlayer}/100
                    </div>
                  </div>
                  <select
                    aria-label="Pick cast member"
                    value={selectedCast.id}
                    onChange={(e) => setSelectedCastId(e.target.value as CastId)}
                    className="bg-[#0b1220] border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                  >
                    {commonwealth.cast.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInteractRelationship(selectedCast.id, 'hangout')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    Crew Hangout
                  </button>
                  <button
                    type="button"
                    onClick={() => onInteractRelationship(selectedCast.id, 'coffee_date')}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Heart className="w-3 h-3" />
                    Pier Coffee Date
                  </button>
                  <button
                    type="button"
                    onClick={() => onInteractRelationship(selectedCast.id, 'pep_talk')}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    Coach Pep Talk
                  </button>
                </div>
              </div>

              {/* Publish FrameFeed Post */}
              <form onSubmit={handlePublish} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={postDraft}
                  onChange={(e) => setPostDraft(e.target.value)}
                  placeholder="Post to FrameFeed..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#131e33] border border-white/12 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-400"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Post
                </button>
              </form>

              {/* CommonsChat DMs */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  CommonsChat DMs
                </div>
                {commonwealth.dms.slice(0, 3).map((dm) => (
                  <div
                    key={dm.id}
                    className="rounded-xl bg-[#131e33] border border-white/10 p-2.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold" style={{ color: dm.accentHex }}>
                        {dm.fromName}
                      </span>
                      <span className="text-slate-500">{dm.timestampLabel}</span>
                    </div>
                    <p className="text-xs text-slate-200 mt-1 leading-snug">{dm.text}</p>
                  </div>
                ))}
              </div>

              {/* Live FrameFeed */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  FrameFeed Stream
                </div>
                {commonwealth.feed.slice(0, 6).map((post) => (
                  <div
                    key={post.id}
                    className="rounded-xl bg-[#10192b] border border-white/10 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold" style={{ color: post.accentHex }}>
                        {post.authorName}
                      </span>
                      <span className="text-slate-400">
                        {post.district} · {post.timestampLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 leading-snug">{post.caption}</p>
                    <button
                      type="button"
                      onClick={() => onToggleLikePost(post.id)}
                      className={`text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                        post.likedByPlayer ? 'text-rose-400' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Heart className="w-3 h-3" />
                      {post.likes}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TAB 3: COMMONS LEADERBOARD, UNDER-GRID, UBD, POLL, RADIO & TV */}
          {tab === 'commons' && (
            <>
              {/* Inverse-Truman 10,000 CR Live Commonwealth Leaderboard */}
              <div
                className="rounded-xl bg-[#111b2f] border border-teal-400/35 p-3 space-y-2"
                data-testid="commonwealth-leaderboard"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
                    10,000 CR Commonwealth Race
                  </span>
                  <span className="font-mono-num text-[10px] font-bold text-amber-300">
                    You: #{campaign.playerRank} / {campaign.leaderboard.length}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1 dock-scroll">
                  {campaign.leaderboard.map((entry) => {
                    const pct = Math.min(100, Math.round((entry.credits / entry.targetCredits) * 100));
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-lg px-2 py-1.5 border ${
                          entry.isPlayer
                            ? 'bg-teal-500/18 border-teal-400/65'
                            : 'bg-[#0b1220] border-white/8'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-white truncate">
                            <span className="font-mono-num text-slate-400 mr-1.5">#{entry.rank}</span>
                            {entry.name}
                          </span>
                          <span className="font-mono-num font-bold text-emerald-300 shrink-0">
                            {entry.credits.toLocaleString()} CR
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: entry.accentHex }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Under-Grid Relays & Sky Prompt Entropy Log */}
              <div className="rounded-xl bg-[#0e192a] border border-cyan-400/30 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                      The Under-Grid &amp; Sky Entropy
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 font-mono-num">
                      Relays {campaign.decryptedCount}/3 · Entropy {campaign.skyEntropyLevel}% · Anomalies {campaign.skyAnomalyCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={campaign.inUnderGrid ? onExitUnderGrid : onEnterUnderGrid}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    {campaign.inUnderGrid ? 'Surface' : 'Descend'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {campaign.underGridTerminals.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onDecryptTerminal(t.id)}
                      className={`px-1.5 py-1 rounded border text-[10px] font-mono-num truncate cursor-pointer ${
                        t.decrypted
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#0b1220] border-white/12 text-slate-300 hover:border-cyan-400'
                      }`}
                    >
                      {t.decrypted ? '✓ ' : ''}
                      {t.code.split('·')[0].trim()}
                    </button>
                  ))}
                </div>
                {campaign.lastAnomaly && (
                  <p className="text-[11px] text-amber-200/95 bg-amber-500/10 border border-amber-400/30 rounded-lg px-2 py-1.5 leading-snug">
                    {campaign.lastAnomaly.radioInterrupt}
                  </p>
                )}
              </div>

              {/* Universal Basic Dividend (UBD) Co-op Claim */}
              <div className="rounded-xl bg-[#11242b] border border-emerald-400/35 p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Universal Basic Dividend (UBD)
                  </div>
                  <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                    +${commonwealth.ubdAvailable}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Claimed total: ${commonwealth.ubdTotalClaimed}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-claim-ubd"
                  onClick={onClaimUbd}
                  disabled={commonwealth.ubdAvailable <= 0}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 disabled:bg-slate-700 disabled:text-slate-400 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs cursor-pointer shrink-0"
                >
                  Claim UBD
                </button>
              </div>

              {/* Direct Democracy Town Surplus Ballot */}
              <div className="rounded-xl bg-[#111b2f] border border-white/12 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <Vote className="w-3.5 h-3.5" />
                    Direct Democracy Poll
                  </span>
                  <span className="text-[10px] text-slate-400">10 AI Citizens + You</span>
                </div>
                <p className="text-xs text-slate-300">{commonwealth.poll.question}</p>
                <div className="space-y-1.5">
                  {commonwealth.poll.proposals.map((prop) => {
                    const totalVotes = prop.aiVotes + (prop.playerVoted ? 3 : 0);
                    return (
                      <button
                        key={prop.id}
                        type="button"
                        data-testid={`poll-${prop.id}`}
                        onClick={() => onVotePoll(prop.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          prop.playerVoted
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-[#0b1220] border-white/10 hover:border-white/25 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs">{prop.title}</span>
                          <span className="font-mono-num text-[11px] font-bold text-teal-300 shrink-0">
                            {totalVotes} votes
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{prop.summary}</p>
                      </button>
                    );
                  })}
                </div>
                {commonwealth.poll.enactedTitle && (
                  <div
                    className="text-[11px] text-emerald-300 font-semibold pt-1"
                    data-testid="poll-enacted"
                  >
                    Enacted Policy: {commonwealth.poll.enactedTitle}
                  </div>
                )}
              </div>

              {/* 4-Station Radio Dial */}
              <div className="rounded-xl bg-[#111b2f] border border-white/12 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    <Radio className="w-3.5 h-3.5" />
                    4-Station Radio Dial
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {radioPlaying ? 'On Air' : 'Tap to Tune'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {commonwealth.radioStations.map((st) => {
                    const active = commonwealth.activeRadioId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSetRadioStation(st.id)}
                        className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-white'
                            : 'bg-[#0b1220] border-white/10 hover:border-white/25 text-slate-300'
                        }`}
                      >
                        <div className="font-mono-num text-[11px] font-bold" style={{ color: st.accentHex }}>
                          {st.freq} {st.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">{st.hostName}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3-Channel First Street TV Tuner */}
              <div className="rounded-xl bg-[#111b2f] border border-white/12 p-3 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
                  <Tv className="w-3.5 h-3.5" />
                  First Street TV Channels
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {commonwealth.tvChannels.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      data-testid={`tv-ch-${ch.id}`}
                      onClick={() => onSetTvChannel(ch.id)}
                      className={`p-2 rounded-lg border text-center cursor-pointer transition-colors ${
                        commonwealth.activeTvChannel === ch.id
                          ? 'bg-rose-500 border-rose-300 text-white font-bold'
                          : 'bg-[#0b1220] border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div className="text-xs font-bold">{ch.code}</div>
                      <div className="text-[10px] opacity-85 truncate">{ch.name}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* TAB 4: FRAY:// APPS, VOLTGLIDE SCOOTER, CO-OP APARTMENTS & 6-TRACK SKILLS */}
          {tab === 'apps' && (
            <>
              {/* VoltGlide E-Scooter & CommonsRide Mobility */}
              <div className="rounded-xl bg-[#111b2f] border border-sky-400/30 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                    <Zap className="w-3.5 h-3.5" />
                    VoltGlide & CommonsRide
                  </span>
                  <span className="font-mono-num text-[11px] text-emerald-300">
                    Battery {commonwealth.scooterBattery}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid="btn-toggle-scooter"
                    onClick={onToggleScooter}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      commonwealth.ridingScooter
                        ? 'bg-teal-400 text-slate-950'
                        : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                    }`}
                  >
                    {commonwealth.ridingScooter ? 'Dock VoltGlide' : 'Ride VoltGlide Scooter'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onHailRide('grand_strait_bridge')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Hail → Bridge
                  </button>
                  <button
                    type="button"
                    onClick={() => onHailRide('frostspire_plaza')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Hail → Frostspire
                  </button>
                </div>
              </div>

              {/* fray:// Citizen-Built Local App Showcase + Mock Commercial Launcher */}
              <div className="rounded-xl bg-[#111b2f] border border-white/12 p-3 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  fray:// Citizen App Showcase
                </div>
                <div className="space-y-2">
                  {commonwealth.frayApps.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-lg bg-[#0b1220] border border-white/10 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono-num text-[11px] font-bold text-teal-300">
                            {app.uri}
                          </div>
                          <div className="text-xs font-semibold text-white">{app.name}</div>
                        </div>
                        <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                          {app.metricValue}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{app.summary}</p>
                      <button
                        type="button"
                        data-testid={`btn-commercial-${app.id}`}
                        onClick={() => onLaunchCommercial(app.id)}
                        className="px-2.5 py-1 rounded bg-teal-500/20 hover:bg-teal-500/35 border border-teal-400/40 text-teal-200 text-[11px] font-semibold cursor-pointer"
                      >
                        Air CH 3 Commercial on First Street TV
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rentable Co-op Apartments */}
              <div className="rounded-xl bg-[#111b2f] border border-white/12 p-3 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Home className="w-3.5 h-3.5" />
                  Co-op Apartments
                </div>
                <div className="space-y-1.5">
                  {commonwealth.apartments.map((apt) => {
                    const leased = commonwealth.leasedApartmentId === apt.id;
                    return (
                      <div
                        key={apt.id}
                        className="rounded-lg bg-[#0b1220] border border-white/10 p-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{apt.name}</div>
                          <div className="text-[10px] text-slate-400">{apt.energyBonus}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onLeaseApartment(apt.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                            leased
                              ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {leased ? 'Leased' : `Lease $${apt.rentCost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6-Track Skills Matrix */}
              <div className="rounded-xl bg-[#111b2f] border border-white/12 p-3 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  6-Track Civic Skills
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {commonwealth.skills.map((sk) => {
                    const cost = 45 + sk.level * 15;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => onTrainSkill(sk.id)}
                        className="p-2 rounded-lg bg-[#0b1220] hover:bg-[#162238] border border-white/10 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-white">{sk.label}</span>
                          <span className="font-mono-num text-teal-300 font-bold">Lv.{sk.level}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                          Train ${cost} · {sk.xp}/{sk.nextXp} XP
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
            </div>
          )}
        </div>

        {/* Bottom Pocket Phone Thumb-Zone Dock (5 core apps, >=48px touch height) */}
        <nav className="grid grid-cols-5 bg-[#0f182a] border-t border-white/12 shrink-0">
          {[
            {
              id: 'messages' as const,
              label: 'Messages',
              icon: MessageSquare,
              badge: phone.unreadMessages,
            },
            {
              id: 'invites' as const,
              label: 'Invites',
              icon: CalendarCheck,
              badge: phone.pendingInvitations,
            },
            {
              id: 'friends' as const,
              label: 'Friends',
              icon: Users,
              badge: 0,
            },
            {
              id: 'ride' as const,
              label: 'Ride',
              icon: Car,
              badge:
                phone.activeRide && phone.activeRide.phase !== 'dropped_off' ? 1 : 0,
            },
            {
              id: 'city' as const,
              label: 'City',
              icon: Compass,
              badge: 0,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = mainTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`phone-tab-${item.id}`}
                onClick={() => {
                  setMainTab(item.id);
                  if (item.id !== 'messages') setActiveThreadId(null);
                }}
                className={`relative min-h-[54px] py-2 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-amber-300 bg-white/6'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
                {item.badge > 0 && (
                  <span className="absolute top-1.5 right-2.5 min-w-4 h-4 px-1 rounded-full bg-teal-400 text-slate-950 text-[9px] font-mono-num font-bold flex items-center justify-center leading-none">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
