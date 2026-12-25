/**
 * FRAYMUS Autonomous Civilization Engine (FACE)
 * Autonomous self-building city logic & distributed agentic urban operating system.
 * Based on the Fraynix Civilization Lab architecture.
 */

export type GrowthPhase = 'genesis' | 'expansion' | 'replication' | 'regeneration';

export interface AutonomousAgentRole {
  id: string;
  name: string;
  category: 'core' | 'infrastructure' | 'civic';
  responsibility: string;
  status: 'active' | 'evaluating' | 'executing' | 'standby';
  currentMetric: string;
}

export interface DecisionRule {
  id: string;
  condition: string;
  thresholdMet: boolean;
  autonomousResponse: string;
  priorityWeight: number;
}

export interface ConstructionProject {
  id: string;
  name: string;
  category: 'residential' | 'energy' | 'water' | 'food' | 'resource' | 'ecological' | 'civic';
  progressPct: number;
  priorityScore: number; // 0 to 100
  materialCost: number;
  proposer: string;
  status: 'proposed' | 'in_progress' | 'completed' | 'suspended';
  blueprintVoxelCount: number;
}

export interface UnifiedWorldEvent {
  eventId: string;
  worldId: string;
  tick: number;
  day: number;
  actorId: string;
  type: string; // e.g. "construction.proposed", "citizen.moved", "economy.trade"
  payload: Record<string, any>;
  status: 'pending' | 'executed' | 'verified';
}

export interface SettlementState {
  day: number;
  tick: number;
  population: number;
  housingCapacity: number;
  foodReserves: number; // 0-100%
  energyReserves: number; // 0-100%
  constructionMaterials: number; // 0-100%
  waterReserves: number; // 0-100%
  ecologicalHealth: number; // 0-100%
  activePhase: GrowthPhase;
  urbanCellCount: number;
  priorities: {
    resourceWorkshop: number;
    residentialBuilding: number;
    foodProduction: number;
    energyInfrastructure: number;
    waterTreatment: number;
    ecologicalSanctuary: number;
  };
  projects: ConstructionProject[];
  rules: DecisionRule[];
  events: UnifiedWorldEvent[];
  agentRoles: AutonomousAgentRole[];
  cognitionSplit: {
    routineExecution: number; // 85%
    lightweightReasoning: number; // 12%
    deepInference: number; // 3%
  };
}

export class AutonomousCityEngine {
  private state: SettlementState;
  private eventCounter = 1840;

  constructor() {
    this.state = this.createInitialState();
  }

  private createInitialState(): SettlementState {
    return {
      day: 2,
      tick: 2880,
      population: 12,
      housingCapacity: 18,
      foodReserves: 73,
      energyReserves: 76,
      constructionMaterials: 45,
      waterReserves: 82,
      ecologicalHealth: 91,
      activePhase: 'expansion',
      urbanCellCount: 1,
      priorities: {
        resourceWorkshop: 55,
        residentialBuilding: 43,
        foodProduction: 27,
        energyInfrastructure: 24,
        waterTreatment: 19,
        ecologicalSanctuary: 12,
      },
      cognitionSplit: {
        routineExecution: 85,
        lightweightReasoning: 12,
        deepInference: 3,
      },
      agentRoles: [
        { id: 'genesis_ai', name: 'Genesis AI', category: 'core', responsibility: 'Establish initial settlement and cellular zoning', status: 'active', currentMetric: 'Cell #1 Established' },
        { id: 'planning_ai', name: 'Planning AI', category: 'core', responsibility: 'Generate adaptive urban layouts and voxel grids', status: 'evaluating', currentMetric: 'Grid Density 0.62' },
        { id: 'construction_ai', name: 'Construction AI', category: 'infrastructure', responsibility: 'Coordinate robotic voxel builders', status: 'executing', currentMetric: '12 active voxels/min' },
        { id: 'energy_ai', name: 'Energy AI', category: 'infrastructure', responsibility: 'Generate, store and distribute microgrid power', status: 'active', currentMetric: 'Solar/Hydro 76% stored' },
        { id: 'water_ai', name: 'Water AI', category: 'infrastructure', responsibility: 'Supply, purify and recycle closed-loop water', status: 'active', currentMetric: 'Closed-loop 82% purity' },
        { id: 'resource_ai', name: 'Resource AI', category: 'infrastructure', responsibility: 'Manage material synthesis and recycling', status: 'active', currentMetric: 'Timber/Stone 45% cap' },
        { id: 'mobility_ai', name: 'Mobility AI', category: 'civic', responsibility: 'Expand pedestrian and commuter networks', status: 'standby', currentMetric: 'Ferry/Tram corridors linked' },
        { id: 'ecological_ai', name: 'Ecological AI', category: 'civic', responsibility: 'Protect and regenerate marine/bay ecosystems', status: 'active', currentMetric: 'Bio-diversity 91%' },
        { id: 'maintenance_ai', name: 'Maintenance AI', category: 'infrastructure', responsibility: 'Detect structural strain and dispatch repairs', status: 'active', currentMetric: '0 critical strains' },
        { id: 'governance_ai', name: 'Governance System', category: 'civic', responsibility: 'Enforce safety boundaries, rights and bylaws', status: 'active', currentMetric: 'Civilization Charter v1.0' },
      ],
      rules: [
        { id: 'r_housing', condition: 'Housing occupancy > 85%', thresholdMet: false, autonomousResponse: 'Propose additional modular residential cell', priorityWeight: 80 },
        { id: 'r_energy', condition: 'Energy reserves fall below 25%', thresholdMet: false, autonomousResponse: 'Prioritize geothermal/solar energy capacity', priorityWeight: 95 },
        { id: 'r_water', condition: 'Water demand exceeds capacity', thresholdMet: false, autonomousResponse: 'Expand closed-loop filtration plant', priorityWeight: 90 },
        { id: 'r_damage', condition: 'Structural damage detected', thresholdMet: false, autonomousResponse: 'Isolate damage sector and deploy repair bots', priorityWeight: 85 },
        { id: 'r_district', condition: 'District reaches capacity (100%)', thresholdMet: false, autonomousResponse: 'Replicate new interconnected urban cell', priorityWeight: 75 },
        { id: 'r_scarcity', condition: 'Resource scarcity detected (< 20%)', thresholdMet: false, autonomousResponse: 'Suspend nonessential construction and boost recycling', priorityWeight: 85 },
        { id: 'r_ecology', condition: 'Ecological health falls below 70%', thresholdMet: false, autonomousResponse: 'Pause expansion and initiate environmental restoration', priorityWeight: 90 },
      ],
      projects: [
        { id: 'proj-1', name: 'Modular Residence #1', category: 'residential', progressPct: 100, priorityScore: 90, materialCost: 20, proposer: 'RedDawn', status: 'completed', blueprintVoxelCount: 320 },
        { id: 'proj-2', name: 'Automated Resource Workshop', category: 'resource', progressPct: 65, priorityScore: 55, materialCost: 30, proposer: 'BlueForge', status: 'in_progress', blueprintVoxelCount: 450 },
        { id: 'proj-3', name: 'Tide-Powered Microgrid Array', category: 'energy', progressPct: 30, priorityScore: 40, materialCost: 25, proposer: 'Nova', status: 'in_progress', blueprintVoxelCount: 280 },
        { id: 'proj-4', name: 'Closed-Loop Hydroponic Garden', category: 'food', progressPct: 10, priorityScore: 35, materialCost: 15, proposer: 'Kepler', status: 'in_progress', blueprintVoxelCount: 190 },
      ],
      events: [
        {
          eventId: 'evt-0001835',
          worldId: 'fraynix-genesis',
          tick: 720,
          day: 1,
          actorId: 'wendel',
          type: 'citizen.action',
          payload: { action: 'Walked the empty tram rails along 7th Street and paired two wool gloves.' },
          status: 'verified',
        },
        {
          eventId: 'evt-0001836',
          worldId: 'fraynix-genesis',
          tick: 980,
          day: 1,
          actorId: 'mina',
          type: 'memory.reflection',
          payload: { reflection: 'The dusk fog stays calm if the soup pot stays simmering.' },
          status: 'verified',
        },
        {
          eventId: 'evt-0001837',
          worldId: 'fraynix-genesis',
          tick: 1120,
          day: 1,
          actorId: 'tycho',
          type: 'citizen.action',
          payload: { action: 'Calibrated the copper azimuth needle for Chronos sunset observation.' },
          status: 'verified',
        },
        {
          eventId: 'evt-0001838',
          worldId: 'fraynix-genesis',
          tick: 1440,
          day: 1,
          actorId: 'red_dawn',
          type: 'construction.completed',
          payload: { structure: 'Modular Residence #1', occupants: 6 },
          status: 'verified',
        },
        {
          eventId: 'evt-0001839',
          worldId: 'fraynix-genesis',
          tick: 2160,
          day: 1,
          actorId: 'blue_forge',
          type: 'construction.proposed',
          payload: { structure: 'Automated Resource Workshop', materialsReq: { stone: 60, wood: 40 } },
          status: 'verified',
        },
      ],
    };
  }

  private listeners = new Set<(state: SettlementState) => void>();

  public subscribe(listener: (state: SettlementState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch (err) {
        console.error('AutonomousCityEngine listener error', err);
      }
    });
  }

  public getSnapshot(): SettlementState {
    return JSON.parse(JSON.stringify(this.state));
  }

  /**
   * Advances the simulation by one full day according to the City Operating System loop.
   */
  public advanceSimulationDay(): SettlementState {
    this.state.day += 1;
    this.state.tick += 1440;

    // 1. Observe state & consumption
    const foodConsumption = Math.round(this.state.population * 1.5);
    const energyConsumption = Math.round(this.state.population * 1.2);
    const waterConsumption = Math.round(this.state.population * 1.3);

    this.state.foodReserves = Math.max(5, this.state.foodReserves - foodConsumption + 14);
    this.state.energyReserves = Math.max(10, this.state.energyReserves - energyConsumption + 16);
    this.state.waterReserves = Math.max(10, this.state.waterReserves - waterConsumption + 15);
    this.state.constructionMaterials = Math.min(100, this.state.constructionMaterials + 12);

    // 2. Check Decision Rules
    const occupancyRate = (this.state.population / this.state.housingCapacity) * 100;
    this.state.rules.forEach(rule => {
      if (rule.id === 'r_housing') rule.thresholdMet = occupancyRate > 85;
      if (rule.id === 'r_energy') rule.thresholdMet = this.state.energyReserves < 25;
      if (rule.id === 'r_water') rule.thresholdMet = this.state.waterReserves < 20;
      if (rule.id === 'r_scarcity') rule.thresholdMet = this.state.constructionMaterials < 20;
      if (rule.id === 'r_ecology') rule.thresholdMet = this.state.ecologicalHealth < 70;
    });

    // 3. Dynamic Priority Updates
    this.state.priorities.residentialBuilding = Math.min(100, Math.round(occupancyRate * 0.8));
    this.state.priorities.energyInfrastructure = Math.min(100, Math.round((100 - this.state.energyReserves) * 1.1));
    this.state.priorities.foodProduction = Math.min(100, Math.round((100 - this.state.foodReserves) * 0.9));
    this.state.priorities.resourceWorkshop = Math.min(100, Math.round((100 - this.state.constructionMaterials) * 0.7));

    // 4. Progress active construction projects
    let materialsSpent = 0;
    this.state.projects.forEach(project => {
      if (project.status === 'in_progress' && this.state.constructionMaterials > 5) {
        project.progressPct = Math.min(100, project.progressPct + 35);
        materialsSpent += 6;
        if (project.progressPct >= 100) {
          project.status = 'completed';
          this.recordEvent(project.proposer, 'construction.completed', {
            structure: project.name,
            day: this.state.day,
          });

          if (project.category === 'residential') {
            this.state.housingCapacity += 6;
          } else if (project.category === 'food') {
            this.state.foodReserves = Math.min(100, this.state.foodReserves + 25);
          } else if (project.category === 'energy') {
            this.state.energyReserves = Math.min(100, this.state.energyReserves + 25);
          }
        }
      }
    });

    this.state.constructionMaterials = Math.max(0, this.state.constructionMaterials - materialsSpent);

    // 5. Check if new housing or projects should be autonomously spawned
    if (occupancyRate > 80 && !this.state.projects.some(p => p.status === 'in_progress' && p.category === 'residential')) {
      const newProjId = `proj-${Date.now().toString(36)}`;
      const newHousing: ConstructionProject = {
        id: newProjId,
        name: `Cellular Habitat Pod #${this.state.projects.length + 1}`,
        category: 'residential',
        progressPct: 0,
        priorityScore: this.state.priorities.residentialBuilding,
        materialCost: 24,
        proposer: 'Planning AI',
        status: 'in_progress',
        blueprintVoxelCount: 360,
      };
      this.state.projects.push(newHousing);
      this.recordEvent('planning_ai', 'construction.proposed', {
        structure: newHousing.name,
        category: 'residential',
        reason: 'Occupancy exceeded 80% threshold',
      });
    }

    // 6. Natural population arrival when housing available
    if (this.state.population < this.state.housingCapacity && this.state.foodReserves > 40 && Math.random() > 0.4) {
      this.state.population += 1;
      this.recordEvent('genesis_ai', 'citizen.arrived', {
        newCitizenCount: 1,
        totalPopulation: this.state.population,
      });
    }

    // 7. Dynamic Citizen Action
    const ACTIONS = [
      { actor: 'wendel', action: 'Sorted and paired 3 lost wool gloves from the 7th Street tram depot.' },
      { actor: 'mina', action: 'Served steaming bowls of root & fish broth to cold ferry deckhands.' },
      { actor: 'red_dawn', action: 'Surveyed north bedrock boundary; laid 32 granite foundation slabs.' },
      { actor: 'blue_forge', action: 'Audited automated inventory ledger and reinforced turret barricade.' },
      { actor: 'nova', action: 'Fastened timber suspension cables connecting red island to shore.' },
      { actor: 'kepler', action: 'Regulated closed-loop water pump; checked hydroponic root health.' },
      { actor: 'tycho', action: 'Tracked marine fog drift across the estuary at dusk.' },
      { actor: 'eyekaughn', action: 'Composed a five-note foghorn harmonized cadence.' },
    ];
    const pickedAction = ACTIONS[Math.floor(Math.random() * ACTIONS.length)];
    this.recordEvent(pickedAction.actor, 'citizen.action', { action: pickedAction.action });

    // 8. Memory Reflection
    const REFLECTIONS = [
      { actor: 'wendel', reflection: 'Every lost thing in the city waits a year for its owner.' },
      { actor: 'mina', reflection: 'The dusk fog stays calm if the soup pot stays simmering.' },
      { actor: 'pi', reflection: 'A cartoon outline around you doesn’t stop you from feeling the harbor wind.' },
      { actor: 'nova', reflection: 'Planks across the ravine hold more than weight; they hold trust.' },
      { actor: 'tycho', reflection: 'Chronos minuteOfDay connects the two shores through sunset light.' },
      { actor: 'blue_forge', reflection: 'Code that defends home is the only code worth compiling.' },
      { actor: 'red_dawn', reflection: 'A perimeter is only as strong as the neighbors inside it.' },
    ];
    const pickedReflection = REFLECTIONS[Math.floor(Math.random() * REFLECTIONS.length)];
    this.recordEvent(pickedReflection.actor, 'memory.reflection', { reflection: pickedReflection.reflection });

    // 9. District expansion & replication check
    if (this.state.population >= 24 && this.state.urbanCellCount === 1) {
      this.state.urbanCellCount = 2;
      this.state.activePhase = 'replication';
      this.recordEvent('genesis_ai', 'district.replicated', {
        newCellId: 'cell-02-estuary',
        cellType: 'interconnected-replicable-unit',
      });
    }

    this.notify();
    return this.getSnapshot();
  }

  /**
   * Triggers an environmental condition or stress test to verify autonomous response rules.
   */
  public triggerStressTest(type: 'energy_dip' | 'housing_crunch' | 'resource_scarcity' | 'ecological_strain'): SettlementState {
    if (type === 'energy_dip') {
      this.state.energyReserves = 18;
      this.recordEvent('energy_ai', 'environment.anomaly', { alert: 'Solar array storm occlusion; energy fell to 18%' });
    } else if (type === 'housing_crunch') {
      this.state.population = this.state.housingCapacity + 2;
      this.recordEvent('governance_ai', 'citizen.influx', { alert: 'Unexpected migrant arrival from mainland' });
    } else if (type === 'resource_scarcity') {
      this.state.constructionMaterials = 12;
      this.recordEvent('resource_ai', 'resource.scarcity', { alert: 'Timber reserves depleted below 15%' });
    } else if (type === 'ecological_strain') {
      this.state.ecologicalHealth = 64;
      this.recordEvent('ecological_ai', 'ecology.warning', { alert: 'Estuary sediment runoff detected' });
    }

    return this.advanceSimulationDay();
  }

  private recordEvent(actorId: string, type: string, payload: Record<string, any>) {
    this.eventCounter += 1;
    const ev: UnifiedWorldEvent = {
      eventId: `evt-${String(this.eventCounter).padStart(7, '0')}`,
      worldId: 'fraynix-genesis',
      tick: this.state.tick,
      day: this.state.day,
      actorId,
      type,
      payload,
      status: 'verified',
    };
    this.state.events.unshift(ev);
    if (this.state.events.length > 30) {
      this.state.events.pop();
    }
  }

  public resetSimulation(): SettlementState {
    this.state = this.createInitialState();
    this.notify();
    return this.getSnapshot();
  }
}

export const autonomousCityEngine = new AutonomousCityEngine();
