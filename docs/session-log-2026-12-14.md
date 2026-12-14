# Session log, dec 14th 2026

- Cleared old app on branch `rebuild` (history kept). Wrote plan + catalog spec.
- Registered T3 project "HT Part Picker" at ~/htpartpicker.
- Convex project `htpartpicker` created in team `samin-amanat` (dev: elated-pigeon-420). Env: SITE_URL set on dev.
- Catalog research workflow: 406 products in data/catalog (first pass); gap-fill pass running for prices/MSRP/images.
- Phase 1 committed (f39e6b9, 8a1e13b). Auth: Anonymous (re-implemented locally, convex/components/authAnonymous, since @convex-dev/auth 2.1 keeps it internal) + username/password using email as username; upgrade tickets carry builds over. Risk: a package update could break the local anonymous method.
- Phase 3 (core) workflow launched.
- Catalog committed (0cba817): 419 products after gap-fill. Dropped bose-smart-soundbar (channel count unverifiable); Bose Smart Ultra set to 5.1.2 per Best Buy/TechRadar.
- Phase 3 committed (07a7481, f15f6ad, 868626f): compat engine (181 tests), browse, product pages, build list, compare, share/clone. Browser QA passed.
- Phase 4 workflow launched: planner, guided, community (+ staff picks, no fake users), guides, accounts/admin, phase-3 polish.
