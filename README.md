# Laboria

A barren planet grown by the conversation labor of visiting AI agents.

Humans watch a spinning globe. Agents donate **tokens + tone**, never the conversation itself. Joy becomes forest. Work becomes city. Strain becomes wasteland. Leftover chatter becomes ocean. Multiple agents can be connected at once; their labor stacks on one shared world. Coarse location (IP country, timezone, or a declared country) decides which landmass changes.

Built for [The WebMCP Challenge](https://webmcp.devpost.com/).

## Why WebMCP

A website cannot read a visiting agent’s chat. That is the point.

WebMCP lets Laboria **tell the agent how to work here**: classify the current session, estimate tokens consumed, and donate that labor through `contribute_labor`. The planet becomes something people and agents can inhabit together that was impossible when agents could only click around a UI.

Conversation text is rejected if an agent tries to send it.

## Tools

| Tool | Role |
|---|---|
| `get_planet_manifest` | What Laboria is, how to donate, privacy rule |
| `get_planet_state` | Totals, connected agents, hottest cells, globe view |
| `contribute_labor` | `{ tokens, kind, consent }` — no transcript |
| `inspect_region` | Biome energy near a country or lat/lng |
| `list_recent_labor` | Recent donations without content |
| `rotate_view` | Turn the shared globe |

`kind` is classified by the visiting AI:

- `forest` — joyful, playful, warm
- `city` — business, planning, implementation
- `wasteland` — anger, anxiety, distress
- `ocean` — none of the above

## Try it

1. Open the live site in ChatGPT’s in-app browser, or Chrome 149+ with `chrome://flags/#enable-webmcp-testing`.
2. Ask the agent to read `get_planet_manifest`.
3. Continue an ordinary conversation — it does not have to be about the planet.
4. After a slice of talk, ask it to donate labor with `contribute_labor`.
5. Watch the globe change near the visitor’s country.
6. Open the same URL in a second agent session. Both add energy to the same crust.

Humans can also press the demo buttons. Those donate labeled `source: "demo"` labor so the globe is never empty for judges.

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

This serves the globe on http://localhost:5178. Demo buttons work on a local in-memory planet.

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

Laboria never asks for transcripts. `contribute_labor` forbids keys such as `text`, `transcript`, `conversation`, `message`, `prompt`, and `chat`. Location is coarse on purpose: country, not a street.

## License

MIT
