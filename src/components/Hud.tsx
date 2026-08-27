import type { ConnectionMode } from "../sync/planetClient";
import type { PlanetState } from "../domain/types";

export function Hud({
  planet,
  mode,
  webmcp,
}: {
  planet: PlanetState;
  mode: ConnectionMode;
  webmcp: "available" | "unavailable";
}) {
  return (
    <div className="hud">
      <span className="pill live">{planet.agents.length} agents connected</span>
      <span className="pill">{mode === "shared" ? "shared planet" : "local planet"}</span>
      <span className={webmcp === "available" ? "pill live" : "pill warn"}>
        WebMCP {webmcp}
      </span>
      <span className="pill">{planet.totals.tokens.toLocaleString()} labor tokens</span>
    </div>
  );
}
