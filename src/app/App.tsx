import { useEffect, useMemo, useRef, useState } from "react";
import { Globe } from "../components/Globe";
import { createPlanet, snapshotPlanet } from "../domain/engine";
import type { PlanetState } from "../domain/types";
import { createLocalClient, createSharedClient, type PlanetClient } from "../sync/planetClient";
import { createTools } from "../webmcp/toolDefinitions";
import { isWebMcpAvailable, registerTool } from "../webmcp/webMcpAdapter";

function sessionId(): string {
  const key = "laboria.agentId";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = `viewer_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(key, id);
  return id;
}

export function App() {
  const [planet, setPlanet] = useState<PlanetState>(() => createPlanet());
  const clientRef = useRef<PlanetClient | null>(null);
  const agentId = useMemo(() => (typeof window === "undefined" ? "boot" : sessionId()), []);
  const liveAnnouncement = useMemo(() => {
    const latest = planet.recent[0];
    const snapshot = snapshotPlanet(planet);
    if (!latest) return "Laboria is waiting for its first contribution.";
    return `${latest.tokens} tokens grew ${latest.kind}${
      latest.country ? ` near ${latest.country}` : ""
    }. The dominant biome is now ${snapshot.dominantBiome}.`;
  }, [planet]);

  useEffect(() => {
    let alive = true;

    const boot = async () => {
      let client: PlanetClient;
      try {
        client = await createSharedClient();
        if (!alive) {
          client.close();
          return;
        }
      } catch {
        client = createLocalClient();
      }

      clientRef.current = client;
      setPlanet(client.getState());
      client.subscribe((next) => {
        if (alive) setPlanet(next);
      });

      if (!isWebMcpAvailable()) return;
      for (const tool of createTools(client, agentId)) {
        const result = await registerTool(tool);
        if (!alive) return;
        if (!result.ok) console.warn(`WebMCP tool ${tool.name} was not registered: ${result.error}`);
      }
    };

    void boot();
    return () => {
      alive = false;
      clientRef.current?.close();
    };
  }, [agentId]);

  return (
    <main className="world-shell">
      <Globe
        planet={planet}
        onViewChange={(yaw, pitch) => {
          void clientRef.current?.rotate(yaw, pitch);
        }}
      />
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </main>
  );
}
