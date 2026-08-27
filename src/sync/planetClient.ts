import type { ContributeInput, LaborEvent, PlanetState } from "../domain/types";
import { contributeLabor, createPlanet, pruneAgents, setView } from "../domain/engine";

export type ConnectionMode = "shared" | "local";

export interface PlanetClient {
  mode: ConnectionMode;
  getState: () => PlanetState;
  contribute: (input: ContributeInput) => Promise<{ event: LaborEvent; state: PlanetState }>;
  rotate: (yaw: number, pitch: number) => Promise<PlanetState>;
  heartbeat: (agentId: string, label?: string) => Promise<void>;
  subscribe: (fn: (state: PlanetState) => void) => () => void;
  close: () => void;
}

function listeners() {
  const set = new Set<(state: PlanetState) => void>();
  return {
    add: (fn: (state: PlanetState) => void) => {
      set.add(fn);
      return () => set.delete(fn);
    },
    emit: (state: PlanetState) => {
      for (const fn of set) fn(state);
    },
  };
}

export function createLocalClient(): PlanetClient {
  let state = createPlanet();
  const hub = listeners();
  return {
    mode: "local",
    getState: () => state,
    contribute: async (input) => {
      const result = contributeLabor(state, input);
      state = result.state;
      hub.emit(state);
      return { event: result.event, state };
    },
    rotate: async (yaw, pitch) => {
      state = setView(state, yaw, pitch);
      hub.emit(state);
      return state;
    },
    heartbeat: async () => {
      state = pruneAgents(state, Date.now());
      hub.emit(state);
    },
    subscribe: (fn) => hub.add(fn),
    close: () => {},
  };
}

async function json<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok || (data && data.ok === false)) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function createSharedClient(): Promise<PlanetClient> {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const wsUrl = `${proto}//${location.host}/api/planet/ws`;
  let state = createPlanet();
  const hub = listeners();
  let socket: WebSocket | null = null;
  let closed = false;
  let retries = 0;

  const apply = (next: PlanetState) => {
    state = next;
    hub.emit(state);
  };

  const connect = () => {
    if (closed) return;
    socket = new WebSocket(wsUrl);
    socket.addEventListener("message", (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === "state" && msg.planet) apply(msg.planet as PlanetState);
      } catch {
        /* ignore malformed frames */
      }
    });
    socket.addEventListener("open", () => {
      retries = 0;
    });
    socket.addEventListener("close", () => {
      if (closed) return;
      const wait = Math.min(8000, 400 * 2 ** retries++);
      setTimeout(connect, wait);
    });
  };

  const boot = await json<{ ok: true; planet: PlanetState }>(await fetch("/api/planet"));
  apply(boot.planet);
  connect();

  return {
    mode: "shared",
    getState: () => state,
    contribute: async (input) => {
      const res = await json<{ ok: true; event: LaborEvent; planet: PlanetState }>(
        await fetch("/api/planet/labor", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        }),
      );
      apply(res.planet);
      return { event: res.event, state: res.planet };
    },
    rotate: async (yaw, pitch) => {
      const res = await json<{ ok: true; planet: PlanetState }>(
        await fetch("/api/planet/view", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ yaw, pitch }),
        }),
      );
      apply(res.planet);
      return res.planet;
    },
    heartbeat: async (agentId, label) => {
      await fetch("/api/planet/presence", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ agentId, label }),
      }).catch(() => {});
    },
    subscribe: (fn) => hub.add(fn),
    close: () => {
      closed = true;
      socket?.close();
    },
  };
}

