# KPK v6 and MARS services

[Start here](CONTRIBUTING.md) · [KPK](apps/kpk/README.md) · [Website and CRM](apps/website/README.md) · [SQLite service](services/event-server/README.md) · [Quality audit](docs/kpk-audit.md)

Run npm run dev at the root for the KPK demo. Use npm run build for the production KPK files under apps/kpk. Run the original KPK commands from that directory. Keep firmware, flashing and the KPK server scripts with KPK. The SQLite service remains separate and does not automatically replace the KPK server.

The prior MARS PDA and Android project stay in [zonzujiro/mars](https://github.com/zonzujiro/mars). Only shared contracts used by the SQLite service are included here. Verify hosting paths, existing saves and service worker scope before changing any deployment.

## GitHub Pages

Before promoting this workspace to main, a repository admin must change Settings → Pages → Build and deployment → Source from the main branch root to GitHub Actions. Leave the live site on the existing source while this migration is only on v6. Never publish the workspace root or apps/kpk wholesale.

The Publish KPK workflow runs on pushes to main or a manual run on main. Pull requests and v6 do not deploy. It builds the production app and uploads only the public site at the artifact root. GitHub mounts it at [the existing /kpk/ URL](https://vitojacksonold.github.io/kpk/) with the service worker alongside index.html and the [installer under flash/](https://vitojacksonold.github.io/kpk/flash/). The website, CRM, event service and Google Apps Script have separate publishing arrangements.

Run `npm run --silent build:pages` from the repository root to create a fresh local artifact and print its path. This uses tracked KPK inputs, the service worker asset list, pack manifest and firmware installer manifests. It never uploads files. Stage new public assets and rebuild KPK before packaging.

## Website and organizer CRM

Use the [manual Cloudflare workflow and setup guide](apps/website/README.md#publish-website-and-crm-from-github). The site and CRM share a Worker and publish separately from KPK. The public domain and live data stay in place during staging and rehearsal.
