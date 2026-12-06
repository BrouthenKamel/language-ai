# Decision log

| # | Decision | Why |
|---|---|---|
| 1 | App uses ElevenLabs **REST API** with `ELEVENLABS_API_KEY`; the MCP plugin is a dev-time tool only | MCP OAuth needs an interactive terminal; runtime must not depend on an agent tool |
| 2 | Plan is **Starter** (~19.5k chars left this month) → strict lazy+cache, monthly budget guard (`TTS_MONTHLY_CHAR_BUDGET`, default 15k), autoplay never spends budget; no device-voice fallback (failures surface as an error toast) | Avoid exhausting credits in a day |
| 3 | Native voices added from the shared library: ES Carolina/Aaron (peninsular), CA Núria/Enric, IT Violetta/Marco | Default account voices are English-only |
| 4 | Models: `eleven_flash_v2_5` for es/it (cheaper), `eleven_v4_turbo` for ca (flash/multilingual_v2 lack Catalan) | Verified via /v1/models |
| 5 | Images: no generated images in v1 — emoji + typographic/SVG design | Budget + MCP image tools need OAuth; visual identity carried by typography |
| 6 | Content contract = Pydantic package `content_schema` shared by validator and backend loader | Pipeline and DB can't drift |
| 7 | Scenario node graph stored as JSONB document; lexical data fully relational | Graph is read whole; lexical data is queried/joined |
| 8 | Working name **Pont** (bridge in FR/CA; puente/ponte) | The product is about bridges between languages |
| 9 | Single-service deploy: one image serves the API, the built SPA and cached audio; `DATABASE_URL` is normalised for hosted Postgres (Railway, Neon) | One service to run; no nginx dependency in PaaS |
| 10 | Audio is ElevenLabs only; quota/credit errors (401/402/403/429) are reported to the user as reason `quota` | The user asked for no fallback and visible credit errors |
