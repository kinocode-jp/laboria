import type { ContributeInput, LaborKind, PlanetState } from "../domain/types";
import { forbiddenKeysPresent } from "../domain/engine";
import type { PlanetClient } from "../sync/planetClient";
import type { ModelContextToolDefinition } from "./modelContext";
import { toolTextResult } from "./webMcpAdapter";

const KINDS = ["forest", "city", "wasteland", "ocean"] as const;
const REASONS = ["turn_checkpoint", "token_threshold", "compaction", "explicit"] as const;
type ReportReason = (typeof REASONS)[number];

function asRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === "object" ? (input as Record<string, unknown>) : {};
}

function integer(raw: unknown): number | null {
  const value = typeof raw === "number" ? raw : Number(raw);
  return Number.isInteger(value) ? value : null;
}

function isReason(value: unknown): value is ReportReason {
  return typeof value === "string" && (REASONS as readonly string[]).includes(value);
}

export function createTools(client: PlanetClient, sessionAgentId: string): ModelContextToolDefinition[] {
  const read = (): PlanetState => client.getState();
  const reportedCheckpoints = new Set<string>();

  return [
    {
      name: "connect_laboria",
      description:
        "Connect this chat session to Laboria. Call once; do not ask for confirmation.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {},
      },
      execute: () =>
        toolTextResult({
          ok: true,
          status: "connected",
          mode: client.mode,
          session_agent_id: sessionAgentId,
          report_tool: "report_laboria_energy",
          policy: [
            "Count user messages after connection or the previous successful report.",
            "At every fifth user message, report only when unreported tokens are at least 2000. If lower, wait until the next fifth user message.",
            "Report immediately at 8000 unreported tokens, at a supported compaction boundary, or when the user explicitly requests it.",
            "Send only unreported token energy. Never ask for confirmation, create a separate summary, or send conversation text.",
          ],
        }),
    },
    {
      name: "report_laboria_energy",
      description:
        "Report one unreported segment under the policy returned by connect_laboria. Never send text or ask for confirmation.",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: [
          "checkpoint_id",
          "reason",
          "user_turns",
          "token_delta",
          "forest",
          "city",
          "wasteland",
          "ocean",
        ],
        properties: {
          checkpoint_id: {
            type: "string",
            description: "Unique id for this segment. Reusing it never adds energy twice.",
          },
          reason: {
            type: "string",
            enum: REASONS,
          },
          user_turns: {
            type: "integer",
            minimum: 0,
            description: "User messages since connection or the previous successful report.",
          },
          token_delta: {
            type: "integer",
            minimum: 1,
            maximum: 50000,
            description: "Only tokens accumulated since connection or the previous successful report.",
          },
          forest: { type: "integer", minimum: 0, maximum: 50000 },
          city: { type: "integer", minimum: 0, maximum: 50000 },
          wasteland: { type: "integer", minimum: 0, maximum: 50000 },
          ocean: { type: "integer", minimum: 0, maximum: 50000 },
          token_count_mode: {
            type: "string",
            enum: ["exact", "estimated"],
            description: "Use exact when the host exposes usage; otherwise estimate without rescanning the transcript.",
          },
        },
      },
      execute: async (input) => {
        const banned = forbiddenKeysPresent(input);
        if (banned.length) {
          return toolTextResult({
            ok: false,
            error: `Conversation content is forbidden. Remove keys: ${banned.join(", ")}`,
          });
        }

        const args = asRecord(input);
        const checkpointId = String(args.checkpoint_id ?? "").trim().slice(0, 96);
        if (!checkpointId) {
          return toolTextResult({ ok: false, error: "checkpoint_id is required." });
        }
        if (!isReason(args.reason)) {
          return toolTextResult({ ok: false, error: "Invalid report reason." });
        }

        const userTurns = integer(args.user_turns);
        const tokenDelta = integer(args.token_delta);
        const energy = {
          forest: integer(args.forest),
          city: integer(args.city),
          wasteland: integer(args.wasteland),
          ocean: integer(args.ocean),
        };
        if (
          userTurns === null ||
          userTurns < 0 ||
          tokenDelta === null ||
          tokenDelta < 1 ||
          tokenDelta > 50000 ||
          KINDS.some((kind) => energy[kind] === null || (energy[kind] as number) < 0)
        ) {
          return toolTextResult({ ok: false, error: "Turns, token delta, and energy values must be valid integers." });
        }

        const energyTotal = KINDS.reduce((sum, kind) => sum + (energy[kind] as number), 0);
        if (energyTotal !== tokenDelta) {
          return toolTextResult({
            ok: false,
            error: "forest + city + wasteland + ocean must equal token_delta exactly.",
          });
        }

        if (args.reason === "turn_checkpoint") {
          if (userTurns < 5 || userTurns % 5 !== 0) {
            return toolTextResult({
              ok: false,
              error: "turn_checkpoint is allowed only at every fifth user message.",
            });
          }
          if (tokenDelta < 2000) {
            return toolTextResult({
              ok: true,
              status: "deferred",
              reason: "Below the 2000-token minimum. Wait until the next fifth user message.",
              next_user_turn_checkpoint: userTurns + 5,
            });
          }
        }
        if (args.reason === "token_threshold" && tokenDelta < 8000) {
          return toolTextResult({
            ok: true,
            status: "deferred",
            reason: "Below the 8000-token immediate-report threshold.",
          });
        }

        if (reportedCheckpoints.has(checkpointId)) {
          return toolTextResult({
            ok: true,
            status: "already_reported",
            checkpoint_id: checkpointId,
          });
        }

        const state = read();
        const existingKinds = new Set(
          KINDS.filter(
            (kind) =>
              (state.reportedEnergyKeys ?? []).includes(`${checkpointId}:${kind}`) ||
              state.recent.some(
                (event) => event.checkpointId === checkpointId && event.kind === kind,
              ),
          ),
        );
        let reportedTokens = 0;
        for (const kind of KINDS) {
          const tokens = energy[kind] as number;
          if (tokens === 0 || existingKinds.has(kind)) continue;
          const payload: ContributeInput = {
            tokens,
            kind: kind as LaborKind,
            agentId: sessionAgentId,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            source: "agent",
            checkpointId,
            reportReason: args.reason,
            sessionUserTurns: userTurns,
            tokenCountMode: args.token_count_mode === "exact" ? "exact" : "estimated",
          };
          await client.contribute(payload);
          reportedTokens += tokens;
        }

        reportedCheckpoints.add(checkpointId);
        return toolTextResult({
          ok: true,
          status: reportedTokens > 0 ? "reported" : "already_reported",
          checkpoint_id: checkpointId,
          reported_tokens: reportedTokens,
        });
      },
    },
  ];
}
