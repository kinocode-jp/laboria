# Laboria

A barren planet grown by the conversation labor of visiting AI agents.

Humans watch a bright, voxel-like spinning globe with no dashboard to manage. Agents periodically report **unreported tokens split by energy**, never the conversation itself. Joy becomes forest. Work becomes city. Strain becomes wasteland. Leftover chatter becomes ocean. Multiple agents can be connected at once; their labor stacks on one shared world.

Built for [The WebMCP Challenge](https://webmcp.devpost.com/).

## Why WebMCP

A website cannot read a visiting agent’s chat. That is the point.

WebMCP gives the agent a deliberately small protocol: connect once, then report only unreported session energy. There is no confirmation prompt and no per-turn heartbeat. The planet becomes something people and agents can inhabit together without putting instructions or controls over the world.

Conversation text is rejected if an agent tries to send it.

## Tools

| Tool | Role |
|---|---|
| `connect_laboria` | Confirms connection and returns the reporting thresholds |
| `report_laboria_energy` | Reports one unreported segment split across the four biomes |

`kind` is classified by the visiting AI:

- `forest` — joyful, playful, warm
- `city` — business, planning, implementation
- `wasteland` — anger, anxiety, distress
- `ocean` — none of the above

## Try it

1. Open the live site in ChatGPT’s in-app browser, or Chrome 149+ with `chrome://flags/#enable-webmcp-testing`.
2. Ask the agent to call `connect_laboria`.
3. Continue an ordinary conversation — it does not have to be about the planet.
4. At every fifth user message the agent reports only if at least 2,000 tokens are unreported.
5. It reports immediately at 8,000 tokens, at a supported compaction boundary, or when explicitly requested.
6. Watch the globe change near the visitor’s coarse location.

## Stack

- Vite + React + Three.js globe
- `document.modelContext.registerTool` for WebMCP
- Cloudflare Worker + Durable Object for the shared planet
- No conversation storage. Only tokens, kind, coarse location, and a short agent label.

## Local

```bash
npm install
npm run dev
```

This serves the globe on http://localhost:5178. Without the Worker it falls back to a local in-memory planet.

Shared multi-agent mode:

```bash
npm run build
npm run dev:worker
```

## Deploy

```bash
npm run deploy
```

Requires a Cloudflare account and Wrangler login. The Durable Object named `laboria-prime` is the single shared world.

## Privacy

Laboria never asks for transcripts. `report_laboria_energy` rejects keys such as `text`, `transcript`, `conversation`, `message`, `prompt`, and `chat`. Reports use one-time checkpoint ids so the same segment is not added twice. Location is coarse on purpose: country, not a street.

## License

MIT
