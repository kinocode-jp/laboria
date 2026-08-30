import {
  CELL_COUNT,
  CELL_DEG,
  FORBIDDEN_LABOR_KEYS,
  LABOR_KINDS,
  LAT_BANDS,
  LNG_BANDS,
  type Cell,
  type ContributeInput,
  type LaborEvent,
  type LaborKind,
  type PlanetSnapshot,
  type PlanetState,
} from "./types";
import { resolveLocation } from "./regions";

const MAX_TOKENS = 50_000;
const MIN_TOKENS = 1;
const RECENT_LIMIT = 48;
const AGENT_TTL_MS = 45_000;

function emptyEnergy() {
  return { forest: 0, city: 0, wasteland: 0, ocean: 0 };
}

export function cellIndex(lat: number, lng: number): number {
  const latI = Math.max(0, Math.min(LAT_BANDS - 1, Math.floor((90 - lat) / CELL_DEG)));
  const wrapped = ((lng + 180) % 360 + 360) % 360;
  const lngI = Math.max(0, Math.min(LNG_BANDS - 1, Math.floor(wrapped / CELL_DEG)));
  return latI * LNG_BANDS + lngI;
}

export function cellCenter(i: number): { lat: number; lng: number } {
  const latI = Math.floor(i / LNG_BANDS);
  const lngI = i % LNG_BANDS;
  return {
    lat: 90 - (latI + 0.5) * CELL_DEG,
    lng: -180 + (lngI + 0.5) * CELL_DEG,
  };
}

export function createPlanet(now = Date.now()): PlanetState {
  const cells: Cell[] = [];
  for (let i = 0; i < CELL_COUNT; i++) {
    const { lat, lng } = cellCenter(i);
    cells.push({ i, lat, lng, ...emptyEnergy() });
  }
  return {
    name: "Laboria",
    seed: "laboria-prime",
    createdAt: now,
    updatedAt: now,
    totals: { tokens: 0, ...emptyEnergy() },
    cells,
    recent: [],
    reportedEnergyKeys: [],
    agents: [],
    view: { yaw: 28, pitch: 12 },
  };
}

export function isLaborKind(value: unknown): value is LaborKind {
  return typeof value === "string" && (LABOR_KINDS as readonly string[]).includes(value);
}

export function forbiddenKeysPresent(input: unknown): string[] {
  if (!input || typeof input !== "object") return [];
  const keys = Object.keys(input as Record<string, unknown>).map((k) => k.toLowerCase());
  return FORBIDDEN_LABOR_KEYS.filter((k) => keys.includes(k));
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

function neighbors(i: number): number[] {
  const latI = Math.floor(i / LNG_BANDS);
  const lngI = i % LNG_BANDS;
  const out: number[] = [];
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLng = -1; dLng <= 1; dLng++) {
      if (dLat === 0 && dLng === 0) continue;
      const nLat = latI + dLat;
      if (nLat < 0 || nLat >= LAT_BANDS) continue;
      const nLng = (lngI + dLng + LNG_BANDS) % LNG_BANDS;
      out.push(nLat * LNG_BANDS + nLng);
    }
  }
  return out;
}

export function dominantOf(energy: { forest: number; city: number; wasteland: number; ocean: number }): LaborKind | "barren" {
  let best: LaborKind | "barren" = "barren";
  let value = 80;
  for (const kind of LABOR_KINDS) {
    if (energy[kind] > value) {
      best = kind;
      value = energy[kind];
    }
  }
  return best;
}

export function snapshotPlanet(state: PlanetState): PlanetSnapshot {
  const ranked = [...state.cells]
    .map((c) => {
      const energy = c.forest + c.city + c.wasteland + c.ocean;
      return { lat: c.lat, lng: c.lng, kind: dominantOf(c), energy };
    })
    .sort((a, b) => b.energy - a.energy)
    .slice(0, 8);
  return {
    name: state.name,
    updatedAt: state.updatedAt,
    connectedAgents: state.agents.length,
    totals: { ...state.totals },
    view: { ...state.view },
    dominantBiome: dominantOf(state.totals),
    hottestCells: ranked.filter((c) => c.energy > 0),
  };
}

export function touchAgent(
  state: PlanetState,
  agentId: string,
  now: number,
  extras?: { label?: string; country?: string },
): PlanetState {
  const agents = state.agents.filter((a) => now - a.lastSeen < AGENT_TTL_MS && a.id !== agentId);
  agents.push({
    id: agentId,
    label: extras?.label?.slice(0, 40) || agentId.slice(0, 10),
    country: extras?.country,
    lastSeen: now,
  });
  return { ...state, agents, updatedAt: now };
}

export function pruneAgents(state: PlanetState, now: number): PlanetState {
  const agents = state.agents.filter((a) => now - a.lastSeen < AGENT_TTL_MS);
  if (agents.length === state.agents.length) return state;
  return { ...state, agents, updatedAt: now };
}

export function setView(state: PlanetState, yaw: number, pitch: number, now = Date.now()): PlanetState {
  return {
    ...state,
    updatedAt: now,
    view: {
      yaw: ((yaw % 360) + 360) % 360,
      pitch: Math.max(-80, Math.min(80, pitch)),
    },
  };
}

export function inspectRegion(state: PlanetState, lat: number, lng: number, radiusDeg = 18) {
  const cells = state.cells.filter((c) => {
    const dLat = Math.abs(c.lat - lat);
    let dLng = Math.abs(c.lng - lng);
    if (dLng > 180) dLng = 360 - dLng;
    return dLat * dLat + dLng * dLng <= radiusDeg * radiusDeg;
  });
  const energy = emptyEnergy();
  let tokens = 0;
  for (const c of cells) {
    energy.forest += c.forest;
    energy.city += c.city;
    energy.wasteland += c.wasteland;
    energy.ocean += c.ocean;
    tokens += c.forest + c.city + c.wasteland + c.ocean;
  }
  return {
    lat,
    lng,
    radiusDeg,
    cellCount: cells.length,
    energy,
    tokens: Math.round(tokens),
    dominant: dominantOf(energy),
  };
}

export function contributeLabor(state: PlanetState, raw: ContributeInput, now = Date.now()): { state: PlanetState; event: LaborEvent } {
  if (!isLaborKind(raw.kind)) {
    throw new Error('kind must be one of forest, city, wasteland, ocean.');
  }
  const tokens = Math.round(Number(raw.tokens));
  if (!Number.isFinite(tokens) || tokens < MIN_TOKENS || tokens > MAX_TOKENS) {
    throw new Error(`tokens must be an integer from ${MIN_TOKENS} to ${MAX_TOKENS}.`);
  }
  const agentId = String(raw.agentId || "").trim().slice(0, 64);
  if (!agentId) throw new Error("agentId is required.");
  const checkpointId = raw.checkpointId?.trim().slice(0, 96);
  const reportKey = checkpointId ? `${checkpointId}:${raw.kind}` : undefined;
  if (reportKey && (state.reportedEnergyKeys ?? []).includes(reportKey)) {
    throw new Error("This checkpoint energy was already reported.");
  }

  const loc = resolveLocation(raw);
  const center = cellIndex(loc.lat, loc.lng);
  const cells = state.cells.map((c) => ({ ...c }));
  const deposit = tokens;
  cells[center][raw.kind] += deposit;
  for (const n of neighbors(center)) {
    cells[n][raw.kind] += deposit * 0.28;
  }

  const totals = {
    tokens: state.totals.tokens + tokens,
    forest: state.totals.forest + (raw.kind === "forest" ? tokens : 0),
    city: state.totals.city + (raw.kind === "city" ? tokens : 0),
    wasteland: state.totals.wasteland + (raw.kind === "wasteland" ? tokens : 0),
    ocean: state.totals.ocean + (raw.kind === "ocean" ? tokens : 0),
  };

  const event: LaborEvent = {
    id: uid("lab"),
    at: now,
    agentId,
    kind: raw.kind,
    tokens,
    lat: loc.lat,
    lng: loc.lng,
    country: loc.country,
    source: raw.source ?? "agent",
    checkpointId,
    reportReason: raw.reportReason,
    sessionUserTurns: raw.sessionUserTurns,
    tokenCountMode: raw.tokenCountMode,
  };

  const next: PlanetState = {
    ...state,
    cells,
    totals,
    updatedAt: now,
    recent: [event, ...state.recent].slice(0, RECENT_LIMIT),
    reportedEnergyKeys: reportKey
      ? [reportKey, ...(state.reportedEnergyKeys ?? [])].slice(0, 512)
      : state.reportedEnergyKeys ?? [],
  };
  // Demo / human UI donations grow the crust but are not "connected AI agents".
  if (event.source === "demo") {
    return { state: next, event };
  }
  return { state: touchAgent(next, agentId, now, { label: raw.label, country: loc.country }), event };
}
