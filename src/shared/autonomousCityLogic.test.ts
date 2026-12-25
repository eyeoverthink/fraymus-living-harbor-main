import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AutonomousCityEngine } from './autonomousCityLogic.ts';

describe('AutonomousCityEngine (FACE)', () => {
  test('creates initial settlement state with 10 agent roles and baseline reserves', () => {
    const engine = new AutonomousCityEngine();
    const snap = engine.getSnapshot();

    assert.equal(snap.day, 2);
    assert.equal(snap.population, 12);
    assert.equal(snap.housingCapacity, 18);
    assert.equal(snap.activePhase, 'expansion');
    assert.equal(snap.agentRoles.length, 10);
    assert.equal(snap.rules.length, 7);
    assert.equal(snap.cognitionSplit.routineExecution, 85);
    assert.equal(snap.cognitionSplit.lightweightReasoning, 12);
    assert.equal(snap.cognitionSplit.deepInference, 3);
  });

  test('advances simulation day and computes resource replenishment & consumption', () => {
    const engine = new AutonomousCityEngine();
    const before = engine.getSnapshot();
    const after = engine.advanceSimulationDay();

    assert.equal(after.day, before.day + 1);
    assert.equal(after.tick, before.tick + 1440);
    assert(after.foodReserves > 0 && after.foodReserves <= 100);
    assert(after.energyReserves > 0 && after.energyReserves <= 100);
  });

  test('stress test triggers autonomous decision rules and priority re-weighting', () => {
    const engine = new AutonomousCityEngine();
    const snap = engine.triggerStressTest('energy_dip');

    const energyRule = snap.rules.find(r => r.id === 'r_energy');
    assert.equal(energyRule?.thresholdMet, true);
    assert(snap.priorities.energyInfrastructure >= 80);
    assert(snap.events.some(e => e.actorId === 'energy_ai'));
  });

  test('housing crunch triggers autonomous proposal for additional modular cells', () => {
    const engine = new AutonomousCityEngine();
    const snap = engine.triggerStressTest('housing_crunch');

    const housingRule = snap.rules.find(r => r.id === 'r_housing');
    assert.equal(housingRule?.thresholdMet, true);
    assert(snap.events.some(e => e.type === 'construction.proposed' || e.type === 'citizen.influx'));
  });

  test('resetSimulation restores default settlement parameters', () => {
    const engine = new AutonomousCityEngine();
    engine.advanceSimulationDay();
    engine.advanceSimulationDay();
    const reset = engine.resetSimulation();

    assert.equal(reset.day, 2);
    assert.equal(reset.population, 12);
    assert.equal(reset.urbanCellCount, 1);
  });
});
