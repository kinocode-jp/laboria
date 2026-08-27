import { contributeLabor, createPlanet, pruneAgents, setView, snapshotPlanet, touchAgent } from "../src/domain/engine";
import type { ContributeInput, PlanetState } from "../src/domain/types";

export interface Env {
  PLANET: DurableObjectNamespace;
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const id = env.PLANET.idFromName("laboria-prime");
      const stub = env.PLANET.get(id);
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};

export class PlanetDO {
  ctx: DurableObjectState;
  env: Env;
  planet: PlanetState | null = null;
  sockets = new Set<WebSocket>();

  constructor(ctx: DurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }

  async load(): Promise<PlanetState> {
    if (this.planet) return pruneAgents(this.planet, Date.now());
    const stored = await this.ctx.storage.get<PlanetState>("planet");
    this.planet = stored ?? createPlanet();
    this.planet = pruneAgents(this.planet, Date.now());
    return this.planet;
  }

  async save(next: PlanetState) {
    this.planet = next;
    await this.ctx.storage.put("planet", next);
    this.broadcast();
  }

  broadcast() {
    if (!this.planet) return;
    const frame = JSON.stringify({ type: "state", planet: this.planet });
    for (const ws of this.sockets) {
      try {
        ws.send(frame);
      } catch {
        this.sockets.delete(ws);
      }
    }
  }

  json(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/planet/ws" && request.headers.get("Upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      server.accept();
      this.sockets.add(server);
      const planet = await this.load();
      server.send(JSON.stringify({ type: "state", planet }));
      server.addEventListener("close", () => this.sockets.delete(server));
      server.addEventListener("error", () => this.sockets.delete(server));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === "/api/planet" && request.method === "GET") {
      const planet = await this.load();
      return this.json({ ok: true, planet, snapshot: snapshotPlanet(planet) });
    }

    if (url.pathname === "/api/planet/labor" && request.method === "POST") {
      let body: ContributeInput;
      try {
        body = (await request.json()) as ContributeInput;
      } catch {
        return this.json({ ok: false, error: "INVALID_JSON" }, 400);
      }
      const cfCountry = (request as Request & { cf?: { country?: string } }).cf?.country;
      try {
        const planet = await this.load();
        const result = contributeLabor(planet, {
          ...body,
          fallbackCountry: body.fallbackCountry || cfCountry,
        });
        await this.save(result.state);
        return this.json({ ok: true, event: result.event, planet: result.state });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return this.json({ ok: false, error: message }, 400);
      }
    }

    if (url.pathname === "/api/planet/view" && request.method === "POST") {
      let body: { yaw?: number; pitch?: number };
      try {
        body = (await request.json()) as { yaw?: number; pitch?: number };
      } catch {
        return this.json({ ok: false, error: "INVALID_JSON" }, 400);
      }
      const planet = await this.load();
      const next = setView(planet, Number(body.yaw ?? planet.view.yaw), Number(body.pitch ?? planet.view.pitch));
      await this.save(next);
      return this.json({ ok: true, planet: next });
    }

    if (url.pathname === "/api/planet/presence" && request.method === "POST") {
      let body: { agentId?: string; label?: string };
      try {
        body = (await request.json()) as { agentId?: string; label?: string };
      } catch {
        return this.json({ ok: false, error: "INVALID_JSON" }, 400);
      }
      const agentId = String(body.agentId || "").trim();
      if (!agentId) return this.json({ ok: false, error: "agentId required" }, 400);
      const planet = await this.load();
      const next = touchAgent(planet, agentId, Date.now(), { label: body.label });
      await this.save(next);
      return this.json({ ok: true, planet: next });
    }

    return this.json({ ok: false, error: "NOT_FOUND" }, 404);
  }
}
