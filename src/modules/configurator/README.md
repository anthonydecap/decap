# Configurator (smARTvalve chest)

Page `/[lang]/configurator` + route handlers `/api/configurator/*`: the visitor chooses a chest size, rank templates and
note ranges, places the pipes, picks a finish, and gets a 3D model plus a price estimate.

## Where the calculation runs (2026-12-02)

- **`engine/`** places the pipes on the site itself: a line-for-line port of the placement engine of PipeCreator
  (`u_Plaatsing.pas`, `u_Configurator.pas`, `u_Prijs.pas` in `TD-organ/Delphi_CNC_PipeCreator`). PipeCreator and the
  website must place the same way (one placement engine), so `engine/engine.test.ts` compares this port with results
  recorded from the Delphi engine (`engine/fixtures/delphi-cases.json`):

  ```
  npx vitest run --config src/modules/configurator/engine/vitest.config.mts
  ```

  (own config: the site's `vitest.config.mts` needs the shop test database). Rule changes are made in PipeCreator first,
  then here; record the fixtures again with `tools/configurator_record_fixtures.py` (PipeCreator repo, needs its
  configurator API running) and run the test.
- **`data/catalog.json`**: the rank templates with only the outer pipe sizes the placement needs, the standard setups,
  chest sizes and finish colours. **`data/prices.server.json`**: the prices, imported by route handlers only, so they
  never reach the browser. Both are made by `tools/configurator_web_export.py` in the PipeCreator repo; run it again
  after a change to a template, a setup, the prices or the colours.
- **Still on the Delphi API** (`CONFIGURATOR_API_URL`, e.g. `http://localhost:8080`): the 3D model, the photo and
  storing an enquiry. Without that env the configurator still places and estimates, but shows no 3D view.

| route | does |
|---|---|
| `GET /api/configurator/catalog` | ranks (name, type, note range, count) + chest sizes + finishes + standard setups, from `data/catalog.json` |
| `POST /api/configurator/configure` | choice -> placement, rows/pipes per rank, warnings, estimate (engine) + `modelUrl` (Delphi API) |
| `GET /api/configurator/model/[id]` | the `.glb`, proxied from the Delphi API |
| `POST /api/configurator/enquiry` | "ask for more information about this configuration": stores it at the API + mails Decap (`sendEnquiry`, Resend, `CONTACT_TO_DECAP`; honeypot `website`, rate limit) |

3D: `@react-three/fiber` + `@react-three/drei`, loaded with `next/dynamic` (no SSR). Texts are English only for now.

Standard setups come from `setups/*.json` in the PipeCreator repo (same shape as a configure request, plus
`name`/`description`); the page offers them under "Start", next to "Blank page". A rank without rows is placed
automatically (as Configurator > Auto-place in PipeCreator), a rank with rows as the 3D panel "Place rank" places it.
A configuration made here becomes a setup with `tools/configurator_setup.py <id> "<name>"` in that repo (the id is
shown under the estimate).

**Next:** the 3D model built in the browser (pipe meshes per template exported from PipeCreator + the flightcase
assembled from its parts), so the Delphi API is no longer needed.

Owner: website = Anthony; this module's logic and the engine = PipeCreator (Tony + Claude), branch `configurator`.
