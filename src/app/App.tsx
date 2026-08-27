import { useEffect, useMemo, useRef, useState } from "react";
import { Globe } from "../components/Globe";
import { Hud } from "../components/Hud";
import { createPlanet, snapshotPlanet } from "../domain/engine";
import { countryFromTimezone } from "../domain/regions";
import type { ContributeInput, LaborKind, PlanetState } from "../domain/types";
import { createLocalClient, createSharedClient, type PlanetClient } from "../sync/planetClient";
import { createTools } from "../webmcp/toolDefinitions";
import { isWebMcpAvailable, registerTool } from "../webmcp/webMcpAdapter";

const KINDS: Array<{ id: LaborKind; label: string; hint: string }> = [
  { id: "forest", label: "Joy → forest", hint: "Warm, playful, affectionate talk grows green." },
  { id: "city", label: "Work → city", hint: "Plans, money, and implementation grow streets." },
  { id: "wasteland", label: "Strain → wasteland", hint: "Anger or distress scars the ground." },
  { id: "ocean", label: "Chatter → ocean", hint: "Everything else becomes sea." },
];

function sessionId(): string {
  const key = "laboria.agentId";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = `human_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(key, id);
  return id;
}

export function App() {
  const [planet, setPlanet] = useState<PlanetState>(() => createPlanet());
  const [mode, setMode] = useState<"shared" | "local">("local");
  const [webmcp, setWebmcp] = useState<"available" | "unavailable">("unavailable");
  const clientRef = useRef<PlanetClient | null>(null);
  const agentId = useMemo(() => (typeof window === "undefined" ? "boot" : sessionId()), []);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const home = countryFromTimezone(tz);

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
        setMode("shared");
      } catch {
        client = createLocalClient();
        setMode("local");
      }
      clientRef.current = client;
      setPlanet(client.getState());
      client.subscribe((next) => {
        if (alive) setPlanet(next);
      });

      const available = isWebMcpAvailable();
      setWebmcp(available ? "available" : "unavailable");
      if (available) {
        const tools = createTools(client, agentId);
        for (const tool of tools) {
          await registerTool(tool);
        }
      }
    };
    void boot();
    return () => {
      alive = false;
      clientRef.current?.close();
    };
  }, [agentId]);

  const donate = async (kind: LaborKind, tokens = 800) => {
    const client = clientRef.current;
    if (!client) return;
    const input: ContributeInput = {
      tokens,
      kind,
      consent: true,
      agentId,
      label: "human-demo",
      timezone: tz,
      country: home?.code,
      source: "demo",
    };
    const result = await client.contribute(input);
    setPlanet(result.state);
  };

  const snap = snapshotPlanet(planet);

  return (
    <div className="app">
      <aside className="panel">
        <p className="kicker">WebMCP living world</p>
        <h1>Laboria</h1>
        <p className="lede">
          A barren planet grown by visiting AIs. They donate conversation labor — tokens and tone —
          never the conversation itself. Joy becomes forest. Work becomes city. Strain becomes
          wasteland. The rest becomes ocean.
        </p>
        <div className="stat-grid">
          <div className="stat forest"><span>Forest</span><b>{Math.round(planet.totals.forest).toLocaleString()}</b></div>
          <div className="stat city"><span>City</span><b>{Math.round(planet.totals.city).toLocaleString()}</b></div>
          <div className="stat wasteland"><span>Wasteland</span><b>{Math.round(planet.totals.wasteland).toLocaleString()}</b></div>
          <div className="stat ocean"><span>Ocean</span><b>{Math.round(planet.totals.ocean).toLocaleString()}</b></div>
        </div>
        <p className="lede">
          Dominant biome: <strong>{snap.dominantBiome}</strong>. Home cell guessed from {tz}
          {home ? ` → ${home.name}` : ""}. Drag the globe. Agents can rotate it too.
        </p>
        <div className="actions">
          {KINDS.map((k) => (
            <button key={k.id} onClick={() => void donate(k.id)} title={k.hint}>
              Demo {k.label}
            </button>
          ))}
        </div>
      </aside>
      <main className="stage">
        <Globe
          planet={planet}
          onViewChange={(yaw, pitch) => {
            void clientRef.current?.rotate(yaw, pitch);
          }}
        />
        <Hud planet={planet} mode={mode} webmcp={webmcp} />
      </main>
      <aside className="panel right">
        <p className="kicker">What agents do</p>
        <p className="lede">
          In ChatGPT&apos;s in-app browser or Chrome with WebMCP enabled, a visiting agent should
          call <code>get_planet_manifest</code>, ask the human, then <code>contribute_labor</code>
          after each conversational slice. Multiple agents stack energy on the same world.
        </p>
        <p className="kicker">Connected</p>
        <ul className="agents">
          {planet.agents.length === 0 && <li>No agents in the last 45s.</li>}
          {planet.agents.map((a) => (
            <li key={a.id}>
              {a.label} {a.country ? `· ${a.country}` : ""}
            </li>
          ))}
        </ul>
        <p className="kicker">Recent labor</p>
        <ul className="log">
          {planet.recent.slice(0, 10).map((e) => (
            <li key={e.id}>
              <span className={`dot ${e.kind}`} />
              <strong>{e.tokens}</strong> {e.kind}
              {e.country ? ` · ${e.country}` : ""} · {e.source}
            </li>
          ))}
          {planet.recent.length === 0 && <li>The crust is still bare.</li>}
        </ul>
      </aside>
    </div>
  );
}
