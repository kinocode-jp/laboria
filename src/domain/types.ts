export const LABOR_KINDS = ["forest", "city", "wasteland", "ocean"] as const;
export type LaborKind = (typeof LABOR_KINDS)[number];

export const LAT_BANDS = 18;
export const LNG_BANDS = 36;
export const CELL_DEG = 10;
export const CELL_COUNT = LAT_BANDS * LNG_BANDS;

export interface CellEnergy {
  forest: number;
  city: number;
  wasteland: number;
  ocean: number;
}

export interface Cell extends CellEnergy {
  i: number;
  lat: number;
  lng: number;
}

export interface LaborEvent {
  id: string;
  at: number;
  agentId: string;
  kind: LaborKind;
  tokens: number;
  lat: number;
  lng: number;
  country?: string;
  source: "agent" | "demo";
  checkpointId?: string;
  reportReason?: "turn_checkpoint" | "token_threshold" | "compaction" | "explicit";
  sessionUserTurns?: number;
  tokenCountMode?: "exact" | "estimated";
}

export interface AgentPresence {
  id: string;
  label: string;
  country?: string;
  lastSeen: number;
}

export interface GlobeView {
  yaw: number;
  pitch: number;
}

export interface PlanetTotals extends CellEnergy {
  tokens: number;
}

export interface PlanetState {
  name: string;
  seed: string;
  createdAt: number;
  updatedAt: number;
  totals: PlanetTotals;
  cells: Cell[];
  recent: LaborEvent[];
  reportedEnergyKeys: string[];
  agents: AgentPresence[];
  view: GlobeView;
}

export interface ContributeInput {
  tokens: number;
  kind: LaborKind;
  agentId: string;
  label?: string;
  lat?: number;
  lng?: number;
  country?: string;
  timezone?: string;
  fallbackCountry?: string;
  source?: "agent" | "demo";
  checkpointId?: string;
  reportReason?: "turn_checkpoint" | "token_threshold" | "compaction" | "explicit";
  sessionUserTurns?: number;
  tokenCountMode?: "exact" | "estimated";
}

export interface ContributeResult {
  ok: true;
  event: LaborEvent;
  planet: PlanetSnapshot;
}

export interface PlanetSnapshot {
  name: string;
  updatedAt: number;
  connectedAgents: number;
  totals: PlanetTotals;
  view: GlobeView;
  dominantBiome: LaborKind | "barren";
  hottestCells: Array<{
    lat: number;
    lng: number;
    kind: LaborKind | "barren";
    energy: number;
  }>;
}

export const FORBIDDEN_LABOR_KEYS = [
  "text",
  "transcript",
  "conversation",
  "message",
  "messages",
  "content",
  "prompt",
  "chat",
  "utterance",
] as const;
