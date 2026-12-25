import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PRICES,
  StreetEconomy,
  StreetLedger,
  composeSeededInstrumental,
  computeTownPayout,
  filterBroadcastLines,
  isPublicText,
} from './streetEconomy.ts';

test('StreetLedger preserves zero-sum double-entry conservation and idempotent keys', () => {
  const ledger = new StreetLedger();
  ledger.open(DEFAULT_PRICES, 1000);
  const openingTotal = ledger.total();
  assert.equal(openingTotal, DEFAULT_PRICES.start * 4 + DEFAULT_PRICES.town);

  const ok1 = ledger.transfer({
    from: 'town',
    to: 'pi',
    amount: 25,
    key: 'pay:1',
    reason: 'Bonus',
    now: 1001,
  });
  const ok2 = ledger.transfer({
    from: 'town',
    to: 'pi',
    amount: 25,
    key: 'pay:1',
    reason: 'Duplicate ignored',
    now: 1002,
  });
  assert.equal(ok1, true);
  assert.equal(ok2, false);
  assert.equal(ledger.total(), openingTotal);
  assert.equal(ledger.balance('pi'), DEFAULT_PRICES.start + 25);
});

test('computeTownPayout distributes surplus above 200 to lowest-balance resident', () => {
  const balances: Record<string, number> = {
    town: 245,
    ikenna: 50,
    mateo: 30,
    nyx: 15,
    pi: 40,
    held: 0,
  };
  const payout = computeTownPayout((a) => balances[a]);
  assert.deepEqual(payout, { to: 'nyx', amount: 45 });
});

test('filterBroadcastLines and isPublicText reject private, alcohol, link, and repeated lines', () => {
  assert.equal(isPublicText('Grand opening of Harbor Cafe'), true);
  assert.equal(isPublicText('My secret key is 12345'), false);

  const res = filterBroadcastLines([
    { speaker: 'ikenna', text: 'Welcome to Harborblock Street Radio on a sunny day!' },
    { speaker: 'ikenna', text: 'Welcome to Harborblock Street Radio on a sunny day!' }, // duplicate
    { speaker: 'nyx', text: 'Grab a beer at the bar tonight.' }, // alcohol
    { speaker: 'pi', text: 'Visit https://example.com right now!' }, // link
    { speaker: 'pi', text: 'Too short' }, // < 4 words
  ]);
  assert.equal(res.kept.length, 1);
  assert.equal(res.dropped.length, 4);
});

test('composeSeededInstrumental produces deterministic pentatonic scores per seed', () => {
  const a = composeSeededInstrumental(4242, 8);
  const b = composeSeededInstrumental(4242, 8);
  const c = composeSeededInstrumental(9999, 8);
  assert.deepEqual(a, b);
  assert.notEqual(a.notes[0].freq, c.notes[0].freq);
  assert.equal(a.notes.length, 8);
});

test('StreetEconomy escrows custom jingles, produces them in Studio, airs them, and settles credits', () => {
  const econ = new StreetEconomy();
  const totalBefore = econ.ledger.total();
  const piBefore = econ.ledger.balance('pi');
  const townBefore = econ.ledger.balance('town');

  const order = econ.commissionJingle('Harbor Lighthouse Festival');
  assert.equal(order.state, 'open');
  assert.equal(econ.ledger.balance('held'), econ.prices.jingle + econ.prices.hostPay * 2);

  // Advance studio ~3.5 seconds so the jingle completes production and goes on air
  let deliveredTitle: string | null = null;
  for (let i = 0; i < 8; i++) {
    const res = econ.step(0.5);
    if (res.delivered) deliveredTitle = res.delivered.title;
  }

  assert.equal(deliveredTitle, 'Jingle: Harbor Lighthouse Festival');
  assert.equal(econ.getOnAir().title, 'Jingle: Harbor Lighthouse Festival');
  // Pi received jingle price minus studioFee; town got studioFee back; total conserved
  assert.equal(econ.ledger.balance('pi'), piBefore + econ.prices.jingle - econ.prices.studioFee);
  assert.equal(econ.ledger.balance('town'), townBefore - econ.prices.jingle + econ.prices.studioFee);
  assert.equal(econ.ledger.total(), totalBefore);
});
