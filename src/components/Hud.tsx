import type { ConnectionMode } from "../sync/planetClient";
import type { PlanetState } from "../domain/types";

export type WebMcpStatus =
  | { state: "checking" }
  | { state: "unavailable" }
  | { state: "ready"; tools: number }
  | { state: "error"; message: string; tools?: number };

export function Hud({
  planet,
  mode,
  webmcp,
}: {
  planet: PlanetState;
  mode: ConnectionMode;
  webmcp: WebMcpStatus;
}) {
  const agents = planet.agents.length;
  const webmcpLabel =
    webmcp.state === "checking"
      ? "WebMCP checking…"
      : webmcp.state === "unavailable"
        ? "WebMCP unavailable"
        : webmcp.state === "ready"
          ? `WebMCP ${webmcp.tools} tools`
          : webmcp.tools
            ? `WebMCP error · ${webmcp.tools} tools`
            : "WebMCP error";
  const webmcpClass =
    webmcp.state === "ready" ? "pill live" : webmcp.state === "error" ? "pill warn" : "pill";

  return (
    <div className="hud">
      <span className={agents > 0 ? "pill live" : "pill"}>
        {agents === 0 ? "No active agents" : `${agents} active agent${agents === 1 ? "" : "s"}`}
      </span>
      <span className="pill">{mode === "shared" ? "shared planet" : "local planet"}</span>
      <span className={webmcpClass} title={webmcp.state === "error" ? webmcp.message : undefined}>
        {webmcpLabel}
      </span>
      <span className="pill">{planet.totals.tokens.toLocaleString()} labor tokens</span>
    </div>
  );
}
