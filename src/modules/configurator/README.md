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
- **`three/`** builds the 3D in the browser: `organScene.ts` puts the pipes of each rank template (the pipe library
  `public/configurator/pipes/<template>.glb`, cut out of PipeCreator's own models by `tools/configurator_pipe_meshes.py`)
  on the places the engine gives, and `flightcase.ts` builds the chest: pipe panel, flightcase walls with their
  openings, bottom, aluminium profiles and the placement of every Adam Hall part (`public/configurator/flightcase/parts.glb`,
  loaded exactly as PipeCreator loads the Fusion exports, `tools/configurator_flightcase_parts.py`). A port of
  `u_FlightCase` + the chest block of `u_3DEngine`; `flightcase.test.ts` compares it with PipeCreator's models for 8 sizes.
  Finishes as PipeCreator makes them: the stain recolours the wood texture (`BeitsMaken`), velvet is the same seamless
  fibre texture (`FluweelTextuur`), abachi at true scale per face (`v3D_Draw4PPlane`). A finish change shows at once.
- **Still on the Delphi API** (`CONFIGURATOR_API_URL`, e.g. `http://localhost:8080`), optional: the photo-realistic
  render (PipeRender) and storing an enquiry (the mail goes through the site). Without that env the configurator is
  complete: placement, 3D, estimate.

| route | does |
|---|---|
| `GET /api/configurator/catalog` | ranks (name, type, note range, count) + chest sizes + finishes + standard setups, from `data/catalog.json` |
| `POST /api/configurator/configure` | choice -> placement, rows/pipes per rank, warnings, estimate (engine); the browser builds the 3D from that |
| `GET /api/configurator/model/[id]` | the `.glb` from the Delphi API (no longer used by the page; kept for the photo id) |
| `POST /api/configurator/enquiry` | "ask for more information about this configuration": stores it at the API + mails Decap (`sendEnquiry`, Resend, `CONTACT_TO_DECAP`; honeypot `website`, rate limit) |

3D: `@react-three/fiber` + `@react-three/drei`, loaded with `next/dynamic` (no SSR). Texts are English only for now.

Standard setups come from `setups/*.json` in the PipeCreator repo (same shape as a configure request, plus
`name`/`description`); the page offers them under "Start", next to "Blank page". A rank without rows is placed
automatically (as Configurator > Auto-place in PipeCreator), a rank with rows as the 3D panel "Place rank" places it.
A configuration made here becomes a setup with `tools/configurator_setup.py <id> "<name>"` in that repo (the id is
shown under the estimate).

**After a change in PipeCreator:** a template, setup, price or colour -> `configurator_web_export.py`; the pipe drawing
-> `configurator_pipe_meshes.py`; the flightcase or its parts -> `configurator_flightcase_parts.py` +
`configurator_record_chest_fixtures.py`; a placement rule -> port it in `engine/` + `configurator_record_fixtures.py`;
then `npx vitest run --config src/modules/configurator/engine/vitest.config.mts`.

**Next:** storing an enquiry in the site's own database (Anthony) so the Delphi API is only needed for the photo.

Owner: website = Anthony; this module's logic and the engine = PipeCreator (Tony + Claude), branch `configurator`.
