# Hockey Agent

A turn-based hockey **agent** career simulator for phones (React Native + Expo).
You don't run a team: you sign players to your agency, negotiate their contracts with
club GMs and grow their careers. The league, clubs and players are fictional.

## Run it

```bash
npm install
npx expo start        # scan the QR code with Expo Go on Android / iOS
npm test              # engine unit tests (Jest)
npm run typecheck     # TypeScript
```

The web build (`npx expo start --web`) is only used for quick previews and screenshots.

## Build an APK / AAB (EAS)

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview      # installable test APK
npx eas-cli@latest build -p android --profile production   # Google Play bundle (AAB)
```

Profiles live in `eas.json`. The first build asks to create the EAS project and an Android keystore.

## Project layout

```
src/
  app/                Expo Router screens ((tabs)/ = Hub, Clients, Scouting, League, Agency)
  engine/             pure TypeScript simulation, no React imports
    config/           all balance constants (league, economy, players, sim)
    data/             fictional clubs, agencies, name pools
    gen/              world + player generation
    sim/              calendar, schedule, match, standings, playoffs
    league/           roster AI, draft, re-signing, free agency, season rollover
    players/          ratings, development, injuries, retirement
    contracts/        market value, cap, contract helpers
    agency/           agency finances
    __tests__/        Jest tests (determinism, invariants, 10-season benchmark)
  state/              Zustand stores + selectors for the UI
  persistence/        SQLite save slots (localStorage on web), JSON export/import
  ui/theme/           design tokens (colors, radii, spacing, fonts) for light and dark
  ui/components/      design-system components
  i18n/               UI strings (en.ts)
design/               approved mockups
```

### Engine notes

- `createNewGame()` builds the world from a seed; `advanceWeek()` simulates one week in place.
- All randomness goes through a seeded RNG whose state is stored in the save, so the same
  seed and the same decisions always produce the same world.
- Long simulations run in chunks of weeks and yield to the UI between chunks (progress modal).
