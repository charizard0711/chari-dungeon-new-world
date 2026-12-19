# Village streets, seating and shared homes

- Primary ground clicks pass through overlapping town artwork. Right-click interactions retain their targets.
- Walking toward or clicking a bench/chair approaches its free front cell and seats the sprite on its cushion. Clicking again stands up; movement leaves the seat. Other players still block occupied front cells.
- Towns extend south to row 34. Four persistent optional shop plots sit at x=2,7,17,22 / y=29. The original optional starter shops are hidden. Village management → 店舗の追加 installs/removes shops. Existing upgraded shops and purchased resident shops are retained on migration. The existing resident-shop unlock costs 10,000 G once; the other plot settings are free.
- Approaching the My House doorway enters the current village's persistent interior. Visitors already admitted to that village can enter the same room, move and chat. House levels and the village furniture editor determine room size and furnishings. The door exits even if a visitor is standing immediately in front of it.

## Validation

`npm run build`, `node scripts/test-town-seating.mjs`, `node scripts/test-walk-batch-client.mjs`, `node scripts/test-town-walk.mjs`.

Isolated local PostgreSQL/gateway: `server/villages-test.mjs` (10 concurrent walking guests, village permissions) and `server/village-expansion-test.mjs` (four plots, persistence, permissions, costs, proximity, house movement/chat/visitors/appearance/isolation). The migration was applied twice to check repeatability. Silent browser QA exercised actual movement clicks, keyboard sitting, doorway entry/exit, visitors, and installation of four shops.

## Release order

Apply `server/village-expansion.sql` transactionally, then install `server/game.mjs` and restart the gateway. Publish the matching frontend only after backend health succeeds. Preserve `public/CNAME` and existing published assets.

The deployment bundle validates the previous gateway hash, saves a remote database dump and gateway copy, and stops on any migration error. Database backups stay on the VPS. A PostgreSQL transaction rolls back failed migration statements. Restoring the previous gateway blocks house entry again; avoid a full database restore after new gameplay writes without assessing those writes.
