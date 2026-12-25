import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  Car,
  Check,
  ChevronRight,
  Clock,
  MapPin,
  MessageSquare,
  Navigation,
  Send,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import type { CastId } from '../game/characterBible';
import {
  resolvePhoneDestinationByQuery,
  type PersonalPhoneSnapshot,
  type PhoneFriend,
  type RideDriverOption,
} from '../game/personalPhone';

export interface RideDraftDestination {
  name: string;
  x: number;
  z: number;
  subtitle?: string;
}

function toCssHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

interface MessagesViewProps {
  phone: PersonalPhoneSnapshot;
  activeThreadId: CastId | null;
  onSelectThread: (friendId: CastId | null) => void;
  onSendMessage: (friendId: CastId, text: string) => void;
  onMarkThreadRead: (friendId: CastId) => void;
  onMeetFriend: (friendId: CastId) => void;
  onPrefillRideTo: (dest: RideDraftDestination) => void;
}

export function PhoneMessagesView({
  phone,
  activeThreadId,
  onSelectThread,
  onSendMessage,
  onMarkThreadRead,
  onMeetFriend,
  onPrefillRideTo,
}: MessagesViewProps) {
  const [draft, setDraft] = useState('');
  const threadEndRef = useRef<HTMLDivElement>(null);

  const activeFriend = activeThreadId
    ? phone.friends.find((f) => f.id === activeThreadId) ?? null
    : null;

  useEffect(() => {
    if (activeFriend && activeFriend.unreadCount > 0) {
      onMarkThreadRead(activeFriend.id);
    }
  }, [activeFriend, onMarkThreadRead]);

  useEffect(() => {
    if (activeFriend) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeFriend?.id, activeFriend?.messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFriend) return;
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(activeFriend.id, cleaned);
    setDraft('');
  };

  if (activeFriend) {
    return (
      <div className="flex flex-col h-full min-h-0" data-testid={`chat-thread-${activeFriend.id}`}>
        {/* Thread Header */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="btn-chat-back"
              onClick={() => onSelectThread(null)}
              className="w-8 h-8 rounded-lg bg-[#162238] hover:bg-[#1e2f4d] text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Back to messages"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-xs text-slate-950 shrink-0"
              style={{ backgroundColor: activeFriend.accentHex }}
            >
              {activeFriend.initials}
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-white truncate leading-tight">
                {activeFriend.fullName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {activeFriend.relationshipLabel} · {activeFriend.onlineStatus}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="btn-chat-meet"
              onClick={() => onMeetFriend(activeFriend.id)}
              title={`Meet ${activeFriend.shortName} at ${activeFriend.spotName}`}
              className="px-2 py-1.5 rounded-lg bg-[#162238] hover:bg-[#1f3150] border border-white/12 text-[11px] font-semibold text-teal-300 cursor-pointer"
            >
              Meet
            </button>
            <button
              type="button"
              data-testid="btn-chat-ride"
              onClick={() =>
                onPrefillRideTo({
                  name: `${activeFriend.shortName} · ${activeFriend.spotName}`,
                  x: activeFriend.spotX,
                  z: activeFriend.spotZ,
                  subtitle: `Meet ${activeFriend.fullName}`,
                })
              }
              title={`Call a ride to ${activeFriend.shortName}`}
              className="px-2 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-[11px] font-semibold text-amber-200 cursor-pointer"
            >
              Ride
            </button>
          </div>
        </div>

        {/* Shared History Context */}
        <div className="mt-2.5 rounded-xl bg-[#111b2e] border border-white/10 px-3 py-2 shrink-0">
          <div className="text-[11px] text-slate-300 leading-snug">
            <span className="font-semibold text-teal-300">How you know {activeFriend.shortName}:</span>{' '}
            {activeFriend.howYouKnowThem}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
            {activeFriend.sharedMemory}
          </div>
        </div>

        {/* Message Bubbles */}
        <div className="flex-1 overflow-y-auto py-3 space-y-2.5 min-h-[190px] dock-scroll">
          {activeFriend.messages.map((msg) => {
            const isPlayer = msg.sender === 'player';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isPlayer ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    isPlayer
                      ? 'bg-teal-500 text-slate-950 font-medium rounded-br-sm'
                      : 'bg-[#17233a] border border-white/10 text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="text-[10px] font-mono-num text-slate-500 mt-0.5 px-1">
                  {msg.timeLabel}
                </span>
              </div>
            );
          })}
          <div ref={threadEndRef} />
        </div>

        {/* Quick Replies */}
        <div className="pt-2 border-t border-white/10 space-y-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {activeFriend.quickReplies.map((reply, idx) => (
              <button
                key={idx}
                type="button"
                data-testid={`btn-quick-reply-${idx}`}
                onClick={() => onSendMessage(activeFriend.id, reply)}
                className="px-2.5 py-1.5 rounded-xl bg-[#152238] hover:bg-[#1e3152] border border-teal-400/25 text-[11px] text-teal-100 text-left transition-colors cursor-pointer"
              >
                {reply}
              </button>
            ))}
          </div>

          {/* Text Input Composer */}
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Text ${activeFriend.shortName}...`}
              data-testid="input-phone-message"
              className="flex-1 bg-[#0b1220] border border-white/15 focus:border-teal-400/70 rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              data-testid="btn-send-phone-message"
              disabled={!draft.trim()}
              className="h-10 px-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-slate-950 font-display font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Inbox List — unread conversations first, then closeness
  const sortedFriends = [...phone.friends].sort((a, b) => {
    if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
    return b.closeness - a.closeness;
  });

  return (
    <div className="space-y-2" data-testid="phone-messages-inbox">
      <div className="flex items-center justify-between px-0.5">
        <h3 className="font-display font-bold text-sm text-white">Messages</h3>
        <span className="text-[11px] font-mono-num text-slate-400">
          {phone.unreadMessages > 0 ? `${phone.unreadMessages} unread` : 'All caught up'}
        </span>
      </div>

      <div className="space-y-1.5">
        {sortedFriends.map((friend) => {
          const lastMsg = friend.messages[friend.messages.length - 1];
          const hasUnread = friend.unreadCount > 0;
          return (
            <button
              key={friend.id}
              type="button"
              data-testid={`msg-row-${friend.id}`}
              onClick={() => {
                onSelectThread(friend.id);
                if (hasUnread) onMarkThreadRead(friend.id);
              }}
              className={`w-full text-left rounded-xl p-2.5 border transition-colors flex items-center gap-3 cursor-pointer ${
                hasUnread
                  ? 'bg-[#15233a] border-teal-400/40 hover:bg-[#1a2c47]'
                  : 'bg-[#101828] border-white/8 hover:bg-[#152035]'
              }`}
            >
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-slate-950 shrink-0"
                style={{ backgroundColor: friend.accentHex }}
              >
                {friend.initials}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs text-white truncate">
                    {friend.fullName}
                  </span>
                  <span className="text-[10px] font-mono-num text-slate-400 shrink-0">
                    {lastMsg?.timeLabel ?? ''}
                  </span>
                </div>
                <p
                  className={`text-xs truncate mt-0.5 ${
                    hasUnread ? 'text-slate-100 font-medium' : 'text-slate-400'
                  }`}
                >
                  {lastMsg?.sender === 'player' ? 'You: ' : ''}
                  {lastMsg?.text}
                </p>
              </div>
              {hasUnread ? (
                <span
                  className="min-w-5 h-5 px-1.5 rounded-full bg-teal-400 text-slate-950 text-[10px] font-mono-num font-bold flex items-center justify-center shrink-0"
                  data-testid={`msg-unread-${friend.id}`}
                >
                  {friend.unreadCount}
                </span>
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-600 shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface InvitesViewProps {
  phone: PersonalPhoneSnapshot;
  onRespondInvitation: (invitationId: string, decision: 'accepted' | 'declined') => void;
  onMeetFriend: (friendId: CastId) => void;
  onPrefillRideTo: (dest: RideDraftDestination) => void;
}

export function PhoneInvitesView({
  phone,
  onRespondInvitation,
  onMeetFriend,
  onPrefillRideTo,
}: InvitesViewProps) {
  const pending = phone.invitations.filter((i) => i.status === 'pending');
  const accepted = phone.invitations.filter((i) => i.status === 'accepted');
  const declined = phone.invitations.filter((i) => i.status === 'declined');

  return (
    <div className="space-y-3" data-testid="phone-invites-view">
      <div className="flex items-center justify-between px-0.5">
        <h3 className="font-display font-bold text-sm text-white">Invitations</h3>
        <span className="text-[11px] font-mono-num text-amber-300">
          {pending.length} waiting
        </span>
      </div>

      {pending.length === 0 && (
        <div className="rounded-xl bg-[#101828] border border-white/10 p-4 text-center">
          <p className="text-xs text-slate-300">No pending invites right now — check your accepted plans below!</p>
        </div>
      )}

      {pending.map((inv) => (
        <div
          key={inv.id}
          data-testid={`invite-card-${inv.id}`}
          className="rounded-xl bg-[#131e33] border border-amber-400/35 p-3 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-xs text-slate-950 shrink-0"
                style={{ backgroundColor: inv.accentHex }}
              >
                {inv.fromName
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')}
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-xs text-white leading-snug">
                  {inv.title}
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  From <span className="font-semibold text-white">{inv.fromName}</span>
                </div>
              </div>
            </div>
            {inv.rewardCash > 0 && (
              <span className="font-mono-num text-xs font-bold text-emerald-300 shrink-0">
                +${inv.rewardCash}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-200 leading-relaxed">&ldquo;{inv.note}&rdquo;</p>

          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              {inv.placeName}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-teal-300" />
              {inv.timeHint}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              data-testid={`btn-accept-invite-${inv.id}`}
              onClick={() => onRespondInvitation(inv.id, 'accepted')}
              className="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Accept
            </button>
            <button
              type="button"
              data-testid={`btn-ride-invite-${inv.id}`}
              onClick={() =>
                onPrefillRideTo({
                  name: inv.placeName,
                  x: inv.x,
                  z: inv.z,
                  subtitle: `Invite from ${inv.fromName}`,
                })
              }
              className="py-2 rounded-lg bg-[#182844] hover:bg-[#22385e] border border-white/12 text-teal-200 font-semibold text-xs flex items-center justify-center gap-1 cursor-pointer"
            >
              <Car className="w-3.5 h-3.5" />
              Ride
            </button>
            <button
              type="button"
              data-testid={`btn-decline-invite-${inv.id}`}
              onClick={() => onRespondInvitation(inv.id, 'declined')}
              className="py-2 rounded-lg bg-[#0d1525] hover:bg-[#17233a] border border-white/10 text-slate-300 text-xs font-medium cursor-pointer"
            >
              Raincheck
            </button>
          </div>
        </div>
      ))}

      {accepted.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5" />
            Accepted Plans ({accepted.length})
          </div>
          {accepted.map((inv) => (
            <div
              key={inv.id}
              data-testid={`accepted-invite-${inv.id}`}
              className="rounded-xl bg-[#0e1b26] border border-emerald-400/35 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-display font-bold text-xs text-white">{inv.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {inv.fromName} · {inv.placeName}
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-emerald-300">Going</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onMeetFriend(inv.fromId)}
                  className="py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
                >
                  Meet {inv.fromName.split(' ')[0]}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onPrefillRideTo({
                      name: inv.placeName,
                      x: inv.x,
                      z: inv.z,
                      subtitle: `Plan with ${inv.fromName}`,
                    })
                  }
                  className="py-2 rounded-lg bg-[#16273c] hover:bg-[#1f3654] border border-white/12 text-amber-200 font-semibold text-xs cursor-pointer"
                >
                  Call Ride There
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {declined.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Rainchecked ({declined.length})
          </div>
          {declined.map((inv) => (
            <div
              key={inv.id}
              className="rounded-xl bg-[#0d1422] border border-white/8 px-3 py-2 flex items-center justify-between text-xs text-slate-400"
            >
              <span className="truncate">{inv.title}</span>
              <span className="text-[10px] shrink-0">Later</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface FriendsViewProps {
  phone: PersonalPhoneSnapshot;
  onOpenChat: (friendId: CastId) => void;
  onMeetFriend: (friendId: CastId) => void;
  onPrefillRideTo: (dest: RideDraftDestination) => void;
}

export function PhoneFriendsView({
  phone,
  onOpenChat,
  onMeetFriend,
  onPrefillRideTo,
}: FriendsViewProps) {
  const sortedFriends = [...phone.friends].sort((a, b) => b.closeness - a.closeness);

  return (
    <div className="space-y-2.5" data-testid="phone-friends-view">
      <div className="flex items-center justify-between px-0.5">
        <h3 className="font-display font-bold text-sm text-white">People Who Know You</h3>
        <span className="text-[11px] font-mono-num text-slate-400">
          {phone.friends.length} friends
        </span>
      </div>

      {sortedFriends.map((friend: PhoneFriend) => (
        <div
          key={friend.id}
          data-testid={`friend-card-${friend.id}`}
          className="rounded-xl bg-[#10192b] border border-white/10 p-3 space-y-2"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs text-slate-950 shrink-0"
                style={{ backgroundColor: friend.accentHex }}
              >
                {friend.initials}
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-white leading-tight truncate">
                  {friend.fullName}
                </div>
                <div className="text-[11px] text-slate-400 truncate">{friend.role}</div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] font-semibold text-teal-300">
                {friend.relationshipLabel}
              </div>
              <div className="font-mono-num text-[10px] text-slate-400">
                Bond {friend.closeness}/100
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-200 leading-snug">{friend.howYouKnowThem}</p>
          <p className="text-[11px] text-slate-400 leading-snug">{friend.sharedMemory}</p>

          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-0.5">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">{friend.spotName}</span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              data-testid={`btn-friend-text-${friend.id}`}
              onClick={() => onOpenChat(friend.id)}
              className="py-2 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/40 text-teal-200 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Text
            </button>
            <button
              type="button"
              data-testid={`btn-friend-meet-${friend.id}`}
              onClick={() => onMeetFriend(friend.id)}
              className="py-2 rounded-lg bg-[#17263f] hover:bg-[#203558] border border-white/12 text-slate-100 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Meet
            </button>
            <button
              type="button"
              data-testid={`btn-friend-ride-${friend.id}`}
              onClick={() =>
                onPrefillRideTo({
                  name: `${friend.shortName} · ${friend.spotName}`,
                  x: friend.spotX,
                  z: friend.spotZ,
                  subtitle: `Meet ${friend.fullName}`,
                })
              }
              className="py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Car className="w-3.5 h-3.5" />
              Ride
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

interface RideViewProps {
  phone: PersonalPhoneSnapshot;
  playerCash: number;
  prefilledDest: RideDraftDestination | null;
  onClearPrefill: () => void;
  onCallRide: (
    optionId: RideDriverOption['id'],
    destName: string,
    destX: number,
    destZ: number,
  ) => void;
  onCancelRide: () => void;
  onSkipRideToDropoff: () => void;
  onRateRide: (rideId: string) => void;
}

export function PhoneRideView({
  phone,
  playerCash,
  prefilledDest,
  onClearPrefill,
  onCallRide,
  onCancelRide,
  onSkipRideToDropoff,
  onRateRide,
}: RideViewProps) {
  const [destTab, setDestTab] = useState<'places' | 'friends'>('places');
  const [selectedDestId, setSelectedDestId] = useState<string>(
    phone.destinations[1]?.id ?? phone.destinations[0]?.id ?? 'dest_frostspire_square',
  );
  const [selectedOptionId, setSelectedOptionId] =
    useState<RideDriverOption['id']>('harbor_cab');
  const [placeQuery, setPlaceQuery] = useState('');

  const selectedOption =
    phone.driverOptions.find((o) => o.id === selectedOptionId) ?? phone.driverOptions[0];

  const aliasMatchedDest = placeQuery.trim()
    ? resolvePhoneDestinationByQuery(placeQuery)
    : null;

  const filteredDestinations = placeQuery.trim()
    ? (() => {
        const q = placeQuery.trim().toLowerCase();
        const list = phone.destinations.filter(
          (d) =>
            d.id === aliasMatchedDest?.id ||
            d.name.toLowerCase().includes(q) ||
            d.district.toLowerCase().includes(q),
        );
        return list.length > 0 ? list : phone.destinations;
      })()
    : phone.destinations;

  const resolvedDest: RideDraftDestination = prefilledDest
    ? prefilledDest
    : (() => {
        const place =
          (placeQuery.trim() && aliasMatchedDest) ||
          phone.destinations.find((d) => d.id === selectedDestId) ||
          phone.destinations[0];
        return {
          name: place.name,
          x: place.x,
          z: place.z,
          subtitle: place.district,
        };
      })();

  const activeRide = phone.activeRide;
  const rideBusy =
    activeRide !== null &&
    (activeRide.phase === 'driver_en_route' || activeRide.phase === 'in_ride');

  const progressPct = (() => {
    if (!activeRide) return 0;
    if (activeRide.phase === 'driver_en_route') {
      return Math.min(
        100,
        Math.round((activeRide.phaseElapsedSec / Math.max(0.2, activeRide.etaSec)) * 100),
      );
    }
    if (activeRide.phase === 'in_ride') {
      return Math.min(
        100,
        Math.round(
          (activeRide.phaseElapsedSec / Math.max(0.5, activeRide.rideDurationSec)) * 100,
        ),
      );
    }
    return 100;
  })();

  return (
    <div className="space-y-3" data-testid="phone-ride-view">
      <div className="flex items-center justify-between px-0.5">
        <h3 className="font-display font-bold text-sm text-white">Call a Ride</h3>
        <span className="text-[11px] font-mono-num text-emerald-300">
          Wallet ${playerCash}
        </span>
      </div>

      {/* Active Ride Tracker */}
      {activeRide && (
        <div
          data-testid="active-ride-card"
          className="rounded-xl bg-[#122036] border border-amber-400/55 p-3 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono-num uppercase tracking-wider text-amber-300 font-bold">
                {activeRide.phase === 'driver_en_route'
                  ? 'Driver Pulling Up'
                  : activeRide.phase === 'in_ride'
                    ? 'En Route to Dropoff'
                    : 'Arrived at Destination'}
              </div>
              <div className="font-display font-bold text-sm text-white mt-0.5">
                {activeRide.driverName} · {activeRide.serviceName}
              </div>
              <div className="text-[11px] text-slate-300">
                {activeRide.vehicleLabel} → {activeRide.destinationName}
              </div>
            </div>
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-slate-950"
              style={{ backgroundColor: toCssHex(activeRide.vehicleColorHex) }}
            >
              <Car className="w-4 h-4" />
            </span>
          </div>

          <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${progressPct}%`,
                backgroundColor: toCssHex(activeRide.vehicleColorHex),
              }}
            />
          </div>

          <p className="text-xs text-amber-100 leading-snug">{activeRide.driverNote}</p>

          {rideBusy && (
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                data-testid="btn-skip-ride"
                onClick={onSkipRideToDropoff}
                className="py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                Arrive Now
              </button>
              <button
                type="button"
                data-testid="btn-cancel-ride"
                onClick={onCancelRide}
                className="py-2 rounded-lg bg-[#1d2b44] hover:bg-rose-500/80 text-slate-100 text-xs font-semibold cursor-pointer"
              >
                {activeRide.phase === 'driver_en_route' ? 'Cancel (Refund)' : 'End Ride'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Selected Destination Summary */}
      <div className="rounded-xl bg-[#101828] border border-white/12 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Destination
          </span>
          <div className="flex rounded-lg bg-[#0a101d] p-0.5 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setDestTab('places');
                onClearPrefill();
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                destTab === 'places' && !prefilledDest
                  ? 'bg-slate-100 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              City Spots
            </button>
            <button
              type="button"
              onClick={() => {
                setDestTab('friends');
                onClearPrefill();
              }}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                destTab === 'friends' && !prefilledDest
                  ? 'bg-slate-100 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              To a Friend
            </button>
          </div>
        </div>

        {prefilledDest ? (
          <div className="rounded-lg bg-amber-500/15 border border-amber-400/45 px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{prefilledDest.name}</div>
              {prefilledDest.subtitle && (
                <div className="text-[11px] text-amber-200 truncate">{prefilledDest.subtitle}</div>
              )}
            </div>
            <button
              type="button"
              onClick={onClearPrefill}
              className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer"
              aria-label="Clear selected destination"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : destTab === 'places' ? (
          <div className="space-y-1.5">
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => {
                const val = e.target.value;
                setPlaceQuery(val);
                const matched = resolvePhoneDestinationByQuery(val);
                if (matched) setSelectedDestId(matched.id);
              }}
              data-testid="input-ride-place-query"
              placeholder="Jump to spot (try sea, beach, pier, ferry)..."
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#090f1d] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <div className="grid grid-cols-1 gap-1.5 max-h-[152px] overflow-y-auto pr-0.5 dock-scroll">
              {filteredDestinations.map((dest) => {
                const active = dest.id === selectedDestId;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    data-testid={`ride-dest-${dest.id}`}
                    onClick={() => setSelectedDestId(dest.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'bg-[#192b47] border-amber-400/70 text-white'
                        : 'bg-[#0b1220] border-white/8 text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{dest.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {dest.district} · {dest.city === 'frostspire' ? 'Frostspire Crossing' : 'Harborblock Bay'}
                      </div>
                    </div>
                    <Navigation
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-amber-300' : 'text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-1.5 max-h-[172px] overflow-y-auto pr-0.5 dock-scroll">
            {phone.friends.map((friend) => (
              <button
                key={friend.id}
                type="button"
                data-testid={`ride-friend-dest-${friend.id}`}
                onClick={() =>
                  onCallRide(
                    selectedOption.id,
                    `${friend.shortName} · ${friend.spotName}`,
                    friend.spotX,
                    friend.spotZ,
                  )
                }
                disabled={rideBusy || playerCash < selectedOption.fare}
                className="w-full text-left px-3 py-2 rounded-lg bg-[#0b1220] hover:bg-[#16243c] border border-white/10 disabled:opacity-45 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {friend.fullName}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">{friend.spotName}</div>
                </div>
                <span className="text-[11px] font-mono-num font-bold text-amber-300 shrink-0">
                  Go ${selectedOption.fare}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Choose Driver & Vehicle */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
          Choose Driver
        </div>
        {phone.driverOptions.map((opt) => {
          const active = opt.id === selectedOption.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`ride-option-${opt.id}`}
              onClick={() => setSelectedOptionId(opt.id)}
              className={`w-full text-left rounded-xl p-2.5 border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                active
                  ? 'bg-[#17263f] border-amber-400/75'
                  : 'bg-[#101828] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-950 shrink-0"
                  style={{ backgroundColor: toCssHex(opt.vehicleColorHex) }}
                >
                  <Car className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xs text-white truncate">
                    {opt.serviceName} · {opt.driverName}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {opt.vehicleLabel}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono-num text-sm font-bold text-emerald-300">
                  ${opt.fare}
                </div>
                <div className="text-[10px] font-mono-num text-slate-400">
                  {Math.round(opt.etaSeconds)}s ETA
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Primary Dispatch CTA */}
      <button
        type="button"
        data-testid="btn-call-ride-submit"
        disabled={rideBusy || playerCash < selectedOption.fare}
        onClick={() =>
          onCallRide(
            selectedOption.id,
            resolvedDest.name,
            resolvedDest.x,
            resolvedDest.z,
          )
        }
        className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-display font-bold text-sm shadow-lg transition-colors cursor-pointer"
      >
        {rideBusy
          ? `${activeRide?.driverName} is on the way...`
          : playerCash < selectedOption.fare
            ? `Need $${selectedOption.fare} for ${selectedOption.serviceName}`
            : `Call ${selectedOption.serviceName} to ${resolvedDest.name} · $${selectedOption.fare}`}
      </button>

      {/* Recent Rides Log */}
      {phone.recentRides.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
            Recent Rides
          </div>
          {phone.recentRides.map((r) => (
            <div
              key={r.id}
              className="rounded-xl bg-[#0e1626] border border-white/8 px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-semibold text-white truncate">{r.destinationName}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {r.driverName} ({r.serviceName}) · ${r.fare} · {r.timeLabel}
                </div>
              </div>
              {r.rated ? (
                <span className="text-[11px] font-semibold text-amber-300 shrink-0 inline-flex items-center gap-0.5">
                  <Star className="w-3 h-3 fill-amber-300" />
                  5.0
                </span>
              ) : (
                <button
                  type="button"
                  data-testid={`btn-rate-ride-${r.id}`}
                  onClick={() => onRateRide(r.id)}
                  className="px-2 py-1 rounded-lg bg-[#182842] hover:bg-amber-500 hover:text-slate-950 text-amber-200 text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  5★ Thanks
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
