# Configurator (smARTvalve chest)

Page `/[lang]/configurator` + route handlers `/api/configurator/*`. The site only shows and collects; every calculation
(rank library, placement, 3D model, price) runs in the **Decap configurator API**, a Delphi program built from the same
units as PipeCreator (repo `TD-organ/Delphi_CNC_PipeCreator`, folder `server/`, see `docs/Configurator_Plan.md` §6 there).
Pipe dimensions and the price list stay on that server.

Env: `CONFIGURATOR_API_URL` (e.g. `https://api.decap.be`; locally `http://localhost:8080`). Without it the page shows
"not available". The enquiry mail uses the site's `sendEnquiry` (Resend, `CONTACT_TO_DECAP`) like the contact forms.

| route | does |
|---|---|
| `GET /api/configurator/catalog` | ranks (name, type, note range, count) + chest sizes + standard setups, cached 5 min |
| `POST /api/configurator/configure` | choice -> placement warnings, estimate, `modelUrl` |
| `GET /api/configurator/model/[id]` | the `.glb` (boxes per pipe + chest), proxied and cached |
| `POST /api/configurator/enquiry` | "ask for more information about this configuration": stores it at the API + mails Decap (honeypot `website`, rate limit) |

3D: `@react-three/fiber` + `@react-three/drei` (`useGLTF`, `Bounds`, `OrbitControls`), loaded with `next/dynamic` (no SSR),
same stack as the `core3D` slice. Texts are English only for now (no Prismic fields yet).

Standard setups: the API reads them from `setups/*.json` in the PipeCreator repo (same shape as a configure request, plus
`name`/`description`) and sends them with the catalog; the page offers them under "Start", next to "Blank page". Placement
uses the same engine as PipeCreator: a rank without rows is placed automatically (as Configurator > Auto-place), a rank
with rows as the 3D panel "Place rank" places it; after each answer the page takes over the rows the engine really placed.
A configuration made here becomes a setup with `tools/configurator_setup.py <id> "<name>"` in that repo (the id is shown
under the estimate).

Owner of this page: website = Anthony (see CLAUDE.md); the API and this module's logic = PipeCreator (Tony + Claude).
