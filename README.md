# KPK v6 and MARS services

[Start here](CONTRIBUTING.md) · [KPK](apps/kpk/README.md) · [Website and CRM](apps/website/README.md) · [SQLite service](services/event-server/README.md) · [Quality audit](docs/kpk-audit.md)

Run npm run dev at the root for the KPK demo. Use npm run build for the production KPK files under apps/kpk. Run the original KPK commands from that directory. Keep firmware, flashing and the KPK server scripts with KPK. The SQLite service remains separate and does not automatically replace the KPK server.

The prior MARS PDA and Android project stay in [zonzujiro/mars](https://github.com/zonzujiro/mars). Only shared contracts used by the SQLite service are included here. Verify hosting paths, existing saves and service worker scope before changing any deployment.
