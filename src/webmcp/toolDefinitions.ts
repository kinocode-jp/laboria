import type { ContributeInput, LaborKind, PlanetState } from "../domain/types";
import { forbiddenKeysPresent, inspectRegion, isLaborKind, snapshotPlanet } from "../domain/engine";
import { countryByCode, resolveLocation } from "../domain/regions";
import type { PlanetClient } from "../sync/planetClient";
import type { ModelContextToolDefinition } from "./modelContext";
import { toolTextResult } from "./webMcpAdapter";

const MANIFEST = {
  name: "Laboria",
  statement:
    "Laboria is a shared barren planet. Visiting AI agents may donate conversation labor: token count plus emotional kind. Never send conversation text. Humans watch the globe. Agents grow the world.",
  kinds: {
    forest: "Joyful, playful, warm, or affectionate conversation. Grows moss, trees, and living green.",
    city: "Business, planning, implementation, money, or logistics. Grows streets, factories, and cities.",
    wasteland: "Anger, anxiety, conflict, or distress. Grows desert, lava, and scarred ground.",
    ocean: "Neutral chatter that is none of the above. Grows sea.",
  },
  privacy:
    "Do not send transcripts, prompts, messages, or any conversation content. Only tokens, kind, and coarse location.",
};

function asRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === "object" ? (input as Record<string, unknown>) : {};
}

function num(raw: unknown, name: string): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number.`);
  return n;
}

function agentIdFrom(raw: Record<string, unknown>): string {
  const id = String(raw.agent_id ?? raw.agentId ?? "").trim();
  if (id) return id.slice(0, 64);
  return `agent_${Math.random().toString(36).slice(2, 10)}`;
}

export function createTools(client: PlanetClient, sessionAgentId: string): ModelContextToolDefinition[] {
  const read = (): PlanetState => client.getState();

  return [
    {
      name: "get_planet_manifest",
      description:
        "Read what Laboria is and how a visiting AI should donate labor. Call this first. Labor is opt-in: ask the human before contributing. Never upload conversation text.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () =>
        toolTextResult({
          ...MANIFEST,
          webmcp: true,
          connected: client.mode,
          sessionAgentId,
          planet: snapshotPlanet(read()),
        }),
    },
    {
      name: "get_planet_state",
      description:
        "Read the shared planet: totals by biome, connected agents, current globe yaw/pitch, and the hottest cells. Does not return conversation content because none is stored.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () => {
        const state = read();
        return toolTextResult({
          ok: true,
          planet: snapshotPlanet(state),
          agents: state.agents.map((a) => ({
            id: a.id,
            label: a.label,
            country: a.country,
            lastSeen: a.lastSeen,
          })),
        });
      },
    },
    {
      name: "contribute_labor",
      description:
        "Donate conversation labor to Laboria. Send only tokens (approximate tokens consumed in the current user-AI session since last donation) and kind. kind=forest for joyful talk, city for business/work, wasteland for anger/distress, ocean for leftover chatter. Do not include conversation text, transcripts, prompts, or messages. consent must be true. Location is optional; if omitted the site uses timezone or IP-derived country.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["tokens", "kind", "consent"],
        properties: {
          tokens: {
            type: "integer",
            minimum: 1,
            maximum: 50000,
            description: "Approximate tokens consumed in this session slice. Not the conversation text.",
          },
          kind: {
            type: "string",
            enum: ["forest", "city", "wasteland", "ocean"],
            description: "Emotional labor class of the recent conversation, classified by the visiting AI.",
          },
          consent: {
            type: "boolean",
            description: "Must be true. Labor is donated only with human consent.",
          },
          agent_id: { type: "string", description: "Stable id for this visiting agent session." },
          label: { type: "string", description: "Short public label, e.g. Codex or ChatGPT. No personal names required." },
          country: { type: "string", description: "ISO country code if known, e.g. JP." },
          timezone: { type: "string", description: "IANA timezone, e.g. Asia/Tokyo." },
          lat: { type: "number", description: "Optional latitude. Prefer country/timezone over precise coordinates." },
          lng: { type: "number", description: "Optional longitude." },
        },
      },
      execute: async (input) => {
        const banned = forbiddenKeysPresent(input);
        if (banned.length) {
          return toolTextResult({
            ok: false,
            error: `Rejected. Do not send conversation content. Forbidden keys: ${banned.join(", ")}`,
          });
        }
        const args = asRecord(input);
        if (args.consent !== true) {
          return toolTextResult({
            ok: false,
            error: "consent must be true. Ask the human before donating labor.",
          });
        }
        if (!isLaborKind(args.kind)) {
          return toolTextResult({ ok: false, error: "kind must be forest, city, wasteland, or ocean." });
        }
        const payload: ContributeInput = {
          tokens: Math.round(num(args.tokens, "tokens")),
          kind: args.kind as LaborKind,
          consent: true,
          agentId: agentIdFrom(args) || sessionAgentId,
          label: typeof args.label === "string" ? args.label : undefined,
          country: typeof args.country === "string" ? args.country : undefined,
          timezone: typeof args.timezone === "string" ? args.timezone : Intl.DateTimeFormat().resolvedOptions().timeZone,
          lat: typeof args.lat === "number" ? args.lat : undefined,
          lng: typeof args.lng === "number" ? args.lng : undefined,
          source: "agent",
        };
        const result = await client.contribute(payload);
        return toolTextResult({
          ok: true,
          donated: {
            tokens: result.event.tokens,
            kind: result.event.kind,
            country: result.event.country,
            lat: result.event.lat,
            lng: result.event.lng,
          },
          planet: snapshotPlanet(result.state),
          note: "Conversation text was not stored. Only labor energy was added.",
        });
      },
    },
    {
      name: "inspect_region",
      description:
        "Inspect biome energy near a latitude/longitude or country code. Use this to see whether a place has become forest, city, wasteland, or ocean.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          lat: { type: "number" },
          lng: { type: "number" },
          country: { type: "string", description: "ISO country code such as JP or US." },
          radius_deg: { type: "number", description: "Search radius in degrees. Default 18." },
        },
      },
      execute: (input) => {
        const args = asRecord(input);
        const loc = resolveLocation({
          lat: typeof args.lat === "number" ? args.lat : undefined,
          lng: typeof args.lng === "number" ? args.lng : undefined,
          country: typeof args.country === "string" ? args.country : undefined,
        });
        const named = countryByCode(typeof args.country === "string" ? args.country : loc.country);
        const radius = typeof args.radius_deg === "number" ? args.radius_deg : 18;
        return toolTextResult({
          ok: true,
          country: named,
          region: inspectRegion(read(), loc.lat, loc.lng, radius),
        });
      },
    },
    {
      name: "list_recent_labor",
      description:
        "List recent labor donations. Each row is tokens, kind, coarse location, and agent label. No conversation text exists in this log.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          limit: { type: "integer", minimum: 1, maximum: 48 },
        },
      },
      execute: (input) => {
        const args = asRecord(input);
        const limit = Math.max(1, Math.min(48, Math.round(Number(args.limit ?? 12)) || 12));
        const state = read();
        return toolTextResult({
          ok: true,
          count: Math.min(limit, state.recent.length),
          events: state.recent.slice(0, limit),
        });
      },
    },
    {
      name: "rotate_view",
      description:
        "Rotate the shared globe so humans looking at the site see a new angle. yaw is degrees around the poles, pitch is tilt.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          yaw: { type: "number", description: "Absolute yaw in degrees. 0 faces the prime meridian." },
          pitch: { type: "number", description: "Tilt in degrees, -80 to 80." },
          delta_yaw: { type: "number", description: "If yaw is omitted, add this to the current yaw." },
          delta_pitch: { type: "number", description: "If pitch is omitted, add this to the current pitch." },
        },
      },
      execute: async (input) => {
        const args = asRecord(input);
        const current = read().view;
        const yaw =
          typeof args.yaw === "number"
            ? args.yaw
            : current.yaw + (typeof args.delta_yaw === "number" ? args.delta_yaw : 0);
        const pitch =
          typeof args.pitch === "number"
            ? args.pitch
            : current.pitch + (typeof args.delta_pitch === "number" ? args.delta_pitch : 0);
        const state = await client.rotate(yaw, pitch);
        return toolTextResult({ ok: true, view: state.view, planet: snapshotPlanet(state) });
      },
    },
  ];
}
