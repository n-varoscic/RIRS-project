## Kaj

US-XX Naslov: kratek opis funkcionalnosti. Specifikacija, načrt in naloge: `docs/specs/NNN-ime/`.

## Spremembe

- backend: …
- frontend: …
- testi: …

## Agentno programiranje

- **Orodje in model:** Claude Code, …
- **Potek:** spec.md (napisala uporabnica, agent pomagal) → plan.md (agent, uporabnica pregledala) → tasks.md (agent) → implementacija in testi (agent)
- **Število popravkov in ročnih posegov:** N (podrobno v `docs/specs/NNN-ime/opombe.md`)
  1. …
- **Dopolnitve v AGENTS.md ali skillih zaradi tega:**
  - …
- **Uporabljeni skilli:** `…` – kako je agent skill uporabil
- **MCP:** `playwright` – kaj je agent preveril v brskalniku

## Preverjanje

- [ ] `npm run lint`, `npm test` in `npm run build` (backend in frontend)
- [ ] CI zelen
- [ ] ročni pregled v aplikaciji
