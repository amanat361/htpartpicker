# Session log, dec 14th 2026

- Cleared old app on branch `rebuild` (history kept). Wrote plan + catalog spec.
- Registered T3 project "HT Part Picker" at ~/htpartpicker.
- Convex project `htpartpicker` created in team `samin-amanat` (dev: elated-pigeon-420). Env: SITE_URL set on dev.
- Catalog research workflow: 406 products in data/catalog (first pass); gap-fill pass running for prices/MSRP/images.
- Phase 1 committed (f39e6b9, 8a1e13b). Auth: Anonymous (re-implemented locally, convex/components/authAnonymous, since @convex-dev/auth 2.1 keeps it internal) + username/password using email as username; upgrade tickets carry builds over. Risk: a package update could break the local anonymous method.
- Phase 3 (core) workflow launched.
