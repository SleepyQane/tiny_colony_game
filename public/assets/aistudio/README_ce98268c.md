# Tiny Colony (Stage 4)

Requires Node.js 18+.

    npm install
    npm run dev       # play locally, usually http://localhost:5173
    npm run build     # production build in dist/ (relative paths, iframe-safe)
    npm run preview   # serve the production build
    npm run smoke     # headless logic check (no GPU needed)

Source: src/world.js (terrain, plants, anthill), src/ant.js (model + animation), src/food.js (crumbs, big food),
src/colony.js (worker AI, cooperative carrying), src/hazards.js (footstep, rain), src/progress.js (orders, perks, frenzy, daily gift), src/audio.js, src/state.js (upgrades, save/load), src/hud.js, src/fx.js, src/input.js, src/main.js.
