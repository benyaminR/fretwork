# Test setup: Fretwork on this Mac

## Once per checkout
- Node 22 (`nvm use`), then `npm ci` at the repo root.
- No `.env` or secret is needed; nothing is copied from the developer's checkout.

## Backend (localhost only)
- `PORT=3000 DATABASE_FILE=/tmp/fretwork-test.db npm run dev -w apps/api`
- Fill in the test login: `DATABASE_FILE=/tmp/fretwork-test.db npm run seed -w apps/api`
  - Test login: `test@fretwork.test` / `fretwork123`, with the 16 ready-made exercises. The seed is idempotent.
- For a clean start, stop the backend, delete `/tmp/fretwork-test.db` and run both commands again.
- Several runs side by side: give each its own `PORT` and `DATABASE_FILE`.

## App (dev build; Expo Go does not work because of react-native-audio-api)
- Boot an iPhone simulator, then from `apps/mobile`: `npx expo run:ios --device "<simulator name>"`. It builds the dev build (bundle id `com.fretwork.app`), installs it and starts Metro.
- To point at another backend port: `xcrun simctl launch <udid> com.fretwork.app -apiUrl http://localhost:3001`.
- The first run that listens asks for the microphone: tap Allow. To test a refused mic, tap Don’t Allow.

## Sounds instead of a guitar
A test path names the one it hears, and the app is opened with it (`-testMicFile <full path>`):
- `apps/mobile/test-sounds/g-c-changes.wav`: C↔G chord changes (for chord-change detection).
- `apps/mobile/test-sounds/a-minor-pentatonic.wav`: A C D E G, then an out-of-scale A# (for scales).
- `apps/mobile/test-sounds/e4-in-tune.wav` and `e4-20-cents-flat.wav`: the high E string in tune and 20 cents flat (for the tuner).

## Missing
- No real guitar: detection and the tuner are checked with the sounds above.
