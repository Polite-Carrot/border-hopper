# Border Hopper

A geography game about crossing the world one land border at a time.

You start in one country and you are given another to reach. You can only
travel to a country that shares a land border with the one you are standing
in. Get there in as few moves as you can.

```
France → Spain → Portugal
```

From France, Spain is a legal move. So are Belgium, Germany and Italy.
Portugal is not — it does not border France. Work out the route yourself.

Stuck? **Hint** outlines the country to head for on the map; a second press
names it. Either one costs the perfect route, and each counts as a hint: a
game has three (`MAX_HINTS` in `src/core/game.ts`), and the button shows how
many are left. When a route
was longer than it needed to be, the result card shows a best route
underneath, and sharing the daily or a campaign level shows squares rather
than countries (🟩 a move that got closer, 🟨 one that did not), so a friend
who has not played yet does not read the answer.

Built with Expo, so iOS, Android and the web all run the same code.

## Quick start

```bash
npm install          # install dependencies
npm start            # Expo dev server (press i, a or w)
npm test             # run the test suite
npm run typecheck    # TypeScript, no emit
```

## Running it

| Target | Command | Notes |
| --- | --- | --- |
| Dev server | `npm start` | Then press `i`, `a` or `w` |
| Web | `npm run web` | Opens in your browser |
| iOS | `npm run ios` | Needs macOS and Xcode |
| Android | `npm run android` | Needs Android Studio or a connected device |

### iOS

Development builds need macOS with Xcode installed.

```bash
npm run ios                          # simulator or connected device
npx expo prebuild --platform ios     # generate the native ios/ project
npx expo run:ios --configuration Release
```

For a release build, open `ios/BorderHopper.xcworkspace` in Xcode after
prebuilding, set your signing team, and archive. Or build in the cloud without
a Mac:

```bash
npx eas build --platform ios
```

`ios/` is generated and gitignored; `npx expo prebuild` recreates it from
`app.config.ts` whenever you need it.

### Android

```bash
npm run android                          # emulator or connected device
npx expo prebuild --platform android     # generate the native android/ project
npx expo run:android --variant release
```

For a distributable build:

```bash
cd android && ./gradlew assembleRelease   # APK
cd android && ./gradlew bundleRelease     # AAB for Google Play
```

or `npx eas build --platform android` to build in the cloud.

### Web

```bash
npm run build:web        # static export into dist/
npx serve dist           # serve it locally
```

## The iOS and Android apps

Capacitor, matching the studio's other games. `ios/` and `android/` are real
projects and are **committed**, because the files that carry consent are
hand-edited and belong in version control:

| | iOS | Android |
| --- | --- | --- |
| Project | `ios/App/` (Xcode) | `android/` (Gradle) |
| Identity | `com.politecarrot.borderhopper` | `com.politecarrot.borderhopper` |
| Consent config | `App/Info.plist` | `app/src/main/AndroidManifest.xml` |

Both declare analytics collection **off at build time**, so nothing can leave
before the player has answered the consent card; the analytics sink turns it on
after they say yes. Neither uses the `..._DEACTIVATED` form of that flag, which
is permanent and makes runtime `setEnabled` calls silently do nothing. iOS also
carries the `NSUserTrackingUsageDescription` string for Apple's tracking
prompt.

```bash
npm run sync:native     # rebuild the web export, then copy it into both apps
npm run open:ios        # Xcode
npm run open:android    # Android Studio
```

`cap sync` copies whatever is in `dist/` without checking how old it is, which
is why `sync:native` rebuilds first. The copied assets
(`ios/App/App/public/`, `android/app/src/main/assets/public/`) are generated
and ignored.

The apps run the same web export the site does, so what ships on a phone is the
build the browser tests cover.

**The app icon** comes from `resources/icon-only.png` (1024 × 1024, opaque,
because Apple rejects icons with transparency). `npm run assets:native`
builds every iOS and Android size from it; Android's adaptive icon uses
`resources/icon-foreground.png`, which is the same artwork, and launchers crop
it to the middle two thirds, so keep anything important in there. The web
icons are in `assets/web/` and the favicon is `assets/favicon.png`.

**Saves live on the phone**, not in the web view. Stats, settings, campaign
progress and the passport go through Capacitor's Preferences plugin --
UserDefaults on iOS, SharedPreferences on Android -- because a web view's
localStorage is not the device's storage: iOS may clear it when space runs
low. Anything an earlier build saved in the web view is moved across the first
time it is read, then removed there. They survive app updates, and go when
the app is deleted. The website keeps using the browser's storage.

**Haptics** go through Capacitor's own haptics plugin. Inside the apps React
Native believes it is running in a browser, where Expo's haptics do nothing,
so `useHaptics` asks Capacitor first: on a phone that is the Taptic Engine or
the vibrator; in a plain browser there is none.

**Daily reminders** are local notifications (`@capacitor/local-notifications`,
`src/reminders/`): the phone schedules them itself, so there is no push
server, no Firebase Cloud Messaging and no APNs key, and nothing leaves the
device. Same design as Color Sort:

- Asked once, never at launch: when a new player taps Continue on the
  first-run consent card, right after Apple's tracking prompt (iOS shows one
  system prompt at a time). Players who answered that card in an earlier
  version get a one-time "Daily reminder?" card instead, after their first
  finished daily or tenth finished game, and only on a calm screen (never
  mid-game or over a result card). Settings has the switch and the time
  (7am-10pm, default 6pm).
- iOS shows the notification prompt once per install and Android at most
  twice. After a refusal, the Settings switch opens the phone's own
  notification settings for the game (iOS `app-settings:`, Android the app's
  `NotificationSettingsPlugin.java`), and coming back with them allowed
  finishes switching reminders on.
- The wording quotes the player's daily streak on the next reminder due, when
  it is two days or more and still alive: "Your daily challenge is ready.
  Keep your 5-day streak alive! 🔥". Otherwise: "A new daily challenge is
  ready."
- The next seven days are scheduled one by one and rebuilt on launch, on
  return to the foreground and on every finished daily, so today's reminder
  is dropped once today is done, and the streak in the wording is always
  true when it fires.
- Android uses inexact alarms; `SCHEDULE_EXACT_ALARM` is removed in the
  manifest, and `res/drawable/ic_stat_daily.xml` is the white status-bar icon.
- Tapping one opens today's daily (a game in progress is left alone).
- "Reset all progress" keeps the reminder choice. The website has none of it.

**Remove Ads** is one non-consumable in-app purchase (`@capgo/native-purchases`,
`src/purchases/`), StoreKit 2 on iOS and Play Billing on Android, ported from
Color Sort. Product ID **`remove_ads`**; the price shown always comes from
the store, in the player's currency.

- The store decides who owns it. It is asked at launch, on every return to
  the foreground, and on iOS whenever a transaction changes (Ask to Buy,
  another device, a refund). A saved copy covers offline launches: a failed
  query keeps it, and only a successful one without the product clears it.
  It sits outside the progress keys, so "Reset all progress" never takes
  away a purchase.
- Owning it means the ads SDK is never started: no ads, no tracking prompt, and the
  personalised-ads switch in Privacy & data is disabled. Buying it mid-session
  stops ads at once; a refund brings them back.
- On the main menu: "Remove ads · £1.99", "Thank you!" for a moment after
  buying, then gone. A payment that is pending (Ask to Buy, a slow method)
  or failed opens Settings, which explains it next to **Restore** ("Bought it
  already?"), which Apple requires. The website shows none of it.

Before it works in the stores:

1. **App Store Connect:** create an In-App Purchase, type Non-Consumable,
   product ID `remove_ads`, with a price, display name, description and
   review screenshot. Attach it to the app version you submit (a first
   in-app purchase is reviewed with the app). Sign the Paid Apps Agreement
   and fill in banking and tax, or the store returns no products. Test from
   TestFlight with a sandbox account.
2. **Play Console:** upload a build with billing to a testing track first;
   then Monetize → Products → In-app products, create `remove_ads` and make
   it Active. Set up a payments profile, and test from an internal testing
   build with your account as a license tester.

If the price shows on the button and a test purchase removes the ads, the
setup is right.

## Deploying to GitHub Pages

Already set up, and it needs nothing configured in the repository settings.

GitHub Pages for this repository publishes the **root of `main`** directly.
So `.github/workflows/publish-web.yml` rebuilds the game on every push to
`main` and commits the result — `index.html`, `404.html`, `.nojekyll` and
`_expo/` — back to that root, which is what Pages then serves. Push code, and
the live site follows a minute later.

The site is at <https://borderhopper.politecarrot.com>.

That means the built bundle is committed to the repository. That is the price
of publishing from a branch rather than from a build artifact, and it is why
`_expo/` is wiped before each copy: bundle filenames are content-hashed, so
old ones would otherwise pile up forever.

If you would rather not commit build output, switch **Settings → Pages →
Source** to **GitHub Actions** and change the workflow's last two steps to
`actions/upload-pages-artifact` and `actions/deploy-pages`. Everything else,
including the base path handling below, stays as it is.

### About the base path

Where the site lives decides how asset URLs have to be written, so the
workflow works it out rather than hard-coding it:

- **Custom domain** (a `CNAME` file in the repo root) — served from the root
  of that domain, so the base path is empty. This repository has one.
- **No custom domain** — Pages serves a project site from
  `https://<owner>.github.io/<repo>/`, so every asset URL needs that prefix.

Either way the value goes into `EXPO_PUBLIC_BASE_URL`, which `app.config.ts`
feeds to Expo's `experiments.baseUrl`. Nothing is hard-coded to this
repository's name or domain; delete the `CNAME` and the next build switches
back to the project-site path on its own.

Two details that are easy to miss, both handled by the workflow:

- `.nojekyll`, without which Pages runs the root through Jekyll — which
  renders `README.md` as the home page and drops the `_expo/` directory for
  starting with an underscore.
- `404.html`, a copy of `index.html`, so deep links fall back to the app.

To reproduce the published root by hand:

```bash
npm run build:web       # or EXPO_PUBLIC_BASE_URL=/border-hopper for a project site
rm -rf _expo icons && cp -R dist/. . && rm -rf dist
touch .nojekyll && cp index.html 404.html
```

`npm run build:web` also runs `scripts/finish-web-build.mjs`, which adds the
home-screen icons and a web manifest. Expo's export ships only a favicon, so
without it iOS uses a screenshot of the page as the icon when someone adds the
game to their home screen.

## The map

The camera frames the country you are in and animates to the next one.

The countries are a layer of their own (`src/ui/map/BaseMap.tsx`), drawn once
for a view with some spare map around the screen and then moved and zoomed
with a CSS transform: no redrawing while the camera glides or a finger drags.
They are drawn again, sharp, once the view settles, and mid-move only if it
zooms or pans too far from where they were drawn. Before this, the world sat
inside the SVG group the camera animates, and an iPhone's WebView re-measured
and repainted every outline on every frame, which made the app stutter where
the website did not. The highlights -- route, current country, destination,
hint, closed borders -- are drawn into the same layer, redrawn once a move
rather than once a frame. The explorer and the markers, which move during
play, stay in an SVG on top, each drawn once on the copy of the world on
screen; both layers read the same Animated values, so they cannot drift
apart. The game clock ticks in its own small component, so the rest of the
screen does not re-render every second.

You can drag and pinch it yourself at any time, and **the map wraps**: keep
dragging west past Alaska and you arrive in Russia, round and round without
ever reaching an edge. The renderer draws the canvas three times side by side
and folds the pan offset back inside one canvas width, so the offset never
grows no matter how long you drag. Vertical drag has no wrap — there is
nothing north of the north pole — so it is bounded instead, with the allowance
growing as you zoom in.

This is why the map is equirectangular rather than the better-looking Natural
Earth 1: only a cylindrical projection repeats cleanly. See "The country data"
below for what that costs.

**Zoom and re-centre buttons** sit at the bottom right of the map. Zooming
out goes as far as the whole world -- pinch, scroll wheel and the − button all
stop there -- and in to nine times the framed view. Each press doubles or
halves, about the middle of the clear part of the map, so the country you are
in stays in view. The explorer and the destination marker keep their size at
every zoom. Re-centre lights up once you have moved the map, and travelling
puts the camera back in charge anyway.

### The traveller

A little explorer in a safari hat stands on the country you are in and
**hops** to each new one -- a quick jump over a border, a long high arc for a
flight -- squashing as he lands, with his shadow left on the ground below. He
stands on dry land in every country, including the ones whose middle is sea,
like Japan and Indonesia. With reduce motion on, he simply appears in the next
country.

### The passport

Every country the explorer stands in earns a **stamp**: the start, every
country passed through and the destination, in every mode, finished or not.
The passport (from the menu) shows them page by continent, and tapping a
stamp puts that country's **flag on his jumper**. The result card shows the
stamps a game added.

- Stamps are earned by playing and only by playing; there is nothing to buy.
- Players from before the passport existed are not handed an empty one: on
  first load it is filled in from the daily results and campaign levels the
  game already kept.
- The flags are the [`country-flag-icons`](https://www.npmjs.com/package/country-flag-icons)
  set, bundled (about 130KB for all 234) so a skin is there instantly and
  offline. Regenerate with `npm run build:flags`.
- When he faces west the explorer is mirrored, but his flag is not: it is never
  back to front.
- "Reset all progress" in Settings clears the passport along with everything
  else.

## Sound

Two sounds, both synthesised with Web Audio rather than shipped as files, the
way the studio's other games do it: a soft upward **hop** at every border
crossed, and a two-second **jingle** on arrival — four notes hopping up a C
major arpeggio, a lift through F and A, a landing on high C over a I–IV–V–I
bass. The hop bends up the same fourth the jingle opens with, so the two sound
like one game. Everything is written down in `src/audio/synth.ts`.

It's quiet by design: measured by rendering the real synth offline, the jingle
peaks at -12.8 dBFS and the hop at -14.1, against the near-0 most game audio
is mastered to. One constant, `VOLUME` in `src/audio/sounds.ts`, if that's
wrong. The audio session is set to "ambient", so it mixes with whatever is
already playing — a podcast keeps going — and follows the iPhone's silent
switch.

Buttons and wrong guesses stay silent on purpose: a click on every tap and a
buzz on every mistake is the fastest way to get sound switched off, and
haptics already cover mistakes.

## The keyboard

The game draws its own keyboard instead of using the platform's, so that its
height is known before it appears. The search field can then sit exactly on
the keyboard's top edge, with the country list filling the space the keyboard
will later occupy -- opening it swaps the list for the keys and moves nothing
else. Typing offers the top three matches above the keys, and hardware
keyboards work on the web for desktop players. See
[ARCHITECTURE.md](ARCHITECTURE.md) for the trade-offs.

## Testing

```bash
npm test
```

87 tests over the rules, run in plain Node because `src/core` imports nothing
from React Native. They cover country data integrity, known borders and
non-borders, pathfinding, game generation, gameplay transitions, daily
determinism, search, and statistics.

## The country data

Everything geographic is generated:

```bash
npm run build:data       # regenerates src/data/world.generated.json
npm run build:flags      # regenerates src/data/flags.generated.json from it
```

Each country also carries its **continent**, from `country-json`, for the
passport's pages.

Source: **Natural Earth 1:50m** country polygons via the
[`world-atlas`](https://github.com/topojson/world-atlas) package. Nothing is
drawn by hand and no border is invented.

**Adjacency is derived from the polygons, not typed in.** In a TopoJSON
topology two countries that share a border share an arc, so the adjacency
graph falls out of the geometry exactly. If the map shows a border, the game
agrees it is one.

### Geographic interpretation

A geography game has to take a position on a handful of genuinely ambiguous
cases. These are the positions this one takes.

**Land borders only** — outside flight mode. Two countries are neighbours when
their territory touches on land. Sea crossings never count, however short: the United Kingdom
borders only Ireland, Spain does not border Morocco, and Japan borders nobody.
This is the single rule the whole game rests on.

**196 countries and 38 territories.** The countries are the 193 UN member
states, plus the two UN observer states (Vatican City and Palestine), plus
Taiwan. Tuvalu and Gibraltar are too small for the 1:50m map, so they come from
the 1:10m one; Gibraltar's border with Spain is declared by hand
(`EXTRA_BORDERS`), since the two maps share no outline.

The territories are Greenland, Puerto Rico, Hong Kong, Macau, Gibraltar,
Western Sahara, the Falklands, the Channel Islands and the rest of those the
map draws (`TERRITORIES` in `scripts/sovereign.ts`). They are places to pass
through: you can walk or fly into them, type them, and stamp them in the
passport, and the search list says whose they are. They are never a start or
a destination. That keeps every daily and campaign level exactly as it was
before they were added, so an app that has not updated yet deals the same
daily as one that has. A test checks that no territory shortens a route
between two countries or changes the order games are dealt in. Most have no
land border and are only reachable in flight mode. Antarctica, and the
overseas departments that are part of France (Réunion, French Guiana), stay
out.

**Unrecognised regions are merged into the state that contains them.** Natural
Earth draws Somaliland, Northern Cyprus and Kosovo separately. Under ISO
3166-1 their territory belongs to Somalia, Cyprus and Serbia, and merging them
keeps the borders that run *through* them intact — without it Somalia would
not border Djibouti. Siachen Glacier is merged into India.

**Exclaves count.** Russia borders Poland and Lithuania only through
Kaliningrad, and Azerbaijan borders Türkiye only through Nakhchivan. Both are
real land borders and both are in the graph.

**Enclaves count.** Lesotho is surrounded by South Africa, San Marino and
Vatican City by Italy. All are ordinary neighbours.

**Borders that exist only through distant overseas territory are excluded.**
This is the one place where playability wins over completeness, and it is
worth being explicit about. French Guiana is an integral overseas department
of France, so France genuinely borders Brazil and Suriname. Including that
edge merges the Americas and Afro-Eurasia into one landmass, and about a
quarter of all country pairs then route their shortest path through it — and
no player is going to guess "Brazil" while standing in France. The edge is
excluded, which leaves **two mainland components**: the Americas, and
Afro-Eurasia. There is no land route between them, and games are never
generated across them.

**Microstates are playable but never the objective.** Monaco, San Marino,
Liechtenstein, Andorra and Vatican City are legal moves and appear in search,
but are never chosen as a start or destination, where they would make for a
frustrating puzzle.

**Antarctica is omitted.** It has no land borders, and an equirectangular
projection stretches it into a distorted band across the bottom of the map.

**The map is equirectangular, so the far north is stretched.** Greenland and
northern Russia are wider than they should be. That is the cost of a map that
wraps: only a cylindrical projection repeats cleanly, and being able to keep
scrolling west into Asia was judged worth more than accurate shapes at 70
degrees north. Every distance, area and adjacency in the game is computed on
the sphere before projection, so nothing the game *decides* is affected.

**Two known gaps in the source data.** Natural Earth 1:50m does not model
Spain's exclaves at Ceuta and Melilla, so Spain does not border Morocco even
though it does in reality. And simplifying polygons for performance means very
short borders can be approximate — but every border in the graph was derived
before simplification, so what is drawn and what is playable always agree.

## Privacy

**Privacy & data** is a screen of its own, reached from a button in Settings
rather than sat among the game toggles: consent is the one thing in there
somebody might come looking for deliberately, months later and in a hurry, so
it gets its own door. Settings shows a one-line summary underneath the button
— "Nothing is being shared" or "Some sharing is switched on" — so the state is
readable without opening it.

It holds two switches, **Send usage data** and **Personalised ads**, both off
until a player turns them on.

A first run asks once, on a card after the how-it-works intro: usage data
only, off, with Continue leaving it off. On iPhone, Apple's tracking prompt
follows it, and allowing tracking turns personalised ads on, as in the
studio's other games; on Android personalised ads stay off until the player
turns them on. One question is the most a first run can carry before consent
becomes a form people tap through, which is not consent. Whether the question has been asked is stored separately from whether
the intro has been seen, so changing one never silently re-asks or skips the
other.

### What "send usage data" actually sends

Eleven events, defined in `src/core/analytics.ts`, none of which leave unless
the switch is on:

| Event | When | Why it earns its place |
| --- | --- | --- |
| `game_start` | a game begins | the denominator for everything else |
| `game_complete` | a game is won | par, time, wrong turns |
| `game_abandoned` | a game is left unfinished | where people give up, and in which country |
| `wrong_guess` | a guess the rules refused | which borders people believe in that do not exist |
| `flight_taken` | a flight rather than a border | whether flight mode's mechanic gets used |
| `campaign_complete` | the 2000th level | how many finish at all |
| `result_shared` | a result is shared | which modes people show off |
| `onboarding_complete` | the how-it-works card is dismissed | how many never start |
| `consent_changed` | a privacy switch moves | whether the asking is reasonable |
| `skin_changed` | a flag is put on the explorer (or taken off) | which countries people are proud of |
| `ad_shown` | an interstitial actually played | real ads per game, to keep the pacing honest |
| `reminder_offer` | the one-time "Daily reminder?" card appears | whether the offer is worth its interruption |
| `reminder_changed` | the daily reminder is turned on or off | how many keep it |
| `hint_used` | a hint is taken, and whether it was the name | where the game expects too much |

`wrong_guess` is the one the privacy screen promises by name: enough of them
together say which countries people get stuck on.

Events raised while consent is off are **dropped, not buffered** — holding
them back for a later yes would be collecting first and asking afterwards.
`track` also swallows everything a backend can throw: an analytics failure
must never cost somebody their game.

In the apps, events go to **Firebase Analytics** (`src/analytics/firebase.ts`
installs it as the sink), which starts with collection off and is switched
on and off with "Send usage data". The personalised-ads switch goes to Unity
Ads and to Firebase's ad-consent signals. Both switches are the only
authority on their question, and anything added later has to read them
first.

### Ratings and feedback

**Rating pop-up.** After the fifteenth finished game the app asks for the
phone's own rating pop-up: Apple's StoreKit review prompt on iOS, Google
Play's in-app review card on Android (`@capacitor-community/in-app-review`).
It is asked for only back on a calm screen after a finished game -- never on
the first launch, during a level, over or straight after another card, or
within 90 seconds of an ad -- and at most once every 30 days. Apple and Google
decide whether it actually appears (Apple: at most 3 times in 365 days per
player) and never tell the app what the player chose. It never appears in
TestFlight; a build run from Xcode shows it but cannot submit. The website has
no store, so it never asks there. Both stores forbid asking "do you like the
game?" first, so nothing comes before it.

**Feedback.** Settings -> Send feedback opens a single text box. Messages go
to the `feedback` collection of Firebase project `border-hopper-5bc52` with
Firestore Lite, loaded only when needed. Each document holds the message, the
game ID, app version, platform, OS version, device model, locale, the highest
campaign level finished and a server timestamp -- no email or anything else
personal. The player only ever sees "Thanks!": as soon as the message arrives,
or after 5 seconds whatever happens. A message that has not arrived is kept on
the device and retried, then again at the next launch; its document ID is
fixed before the first try, so a retry can never store it twice.
`firestore.rules` lets clients create exactly that shape and nothing else --
no reads, updates or deletes -- and is deployed with
`firebase deploy --only firestore:rules`.

Everything to tune -- numbers, wording, Firebase keys -- is in
`src/feedback/config.ts`. The keys are the public client keys from
GoogleService-Info.plist and google-services.json (the website uses the iOS
one); nothing secret. To ask for the rating pop-up without waiting, set
`REVIEW_PROMPT.debugForce` to true in a build run from Xcode or Android
Studio (never ship it true).

### Ads

Interstitials from **Unity Ads**, through the studio's shared
`@politecarrot/capacitor-unity-ads` package (pinned to the same commit as
Color Sort), with Border Hopper's own game IDs and placements in
`src/ads/ads.ts`. They only exist in the iOS and Android apps; on the website
every call is a no-op.

A Unity LevelPlay plugin for iOS is parked in `packages/capacitor-levelplay`,
not wired in: on TestFlight, loading a LevelPlay ad turned the game screen
black from the third level on. Its README says how to switch it back on.

**When:** only when a player leaves a finished game from its result card
(next level, new game, menu), and only if it has been at least **two minutes
and three finished games** since the last one. The clock starts at launch,
so nobody sees an ad in their first two minutes or before their third
finished game. Never mid-route, never on abandoning a game. The rule is
`src/ads/policy.ts`, tested on its own.

**Never waits:** an ad starts loading one game before it could be due. If
none has loaded by the time it is allowed, the game carries straight on and
the next one is tried later.

**Consent:** the saved personalised-ads choice is applied before the SDK
starts. On iPhone, Unity only personalises with both that switch on and
Apple's tracking allowed; the package re-checks before every load. To see
test ads on a phone, register it under Unity Dashboard → Monetization →
Settings → Test device; the build itself always requests real ads.

Off is the default because a player who has never been asked has not agreed,
and because a player upgrading from a build without these switches has not
been asked either. Loading settings merges the defaults under whatever is
stored, so a missing answer reads as no rather than undefined; there is a test
for exactly that.

Everything else — statistics, settings, campaign progress, daily results — is
stored on the device. There is no account and no backend.

## Game modes

**Campaign** — 2000 fixed levels that everyone climbs in the same order.

*Levels 1–1000* get harder two ways at once. Routes grow from two moves to twelve — three
warm-up levels, three-move routes from level 4, then one move longer every 60
to 150 levels to the end — and the countries used as start and destination get
steadily less familiar: level 1 is Canada to Mexico, level 1000 is a
twelve-country trek across Africa and Eurasia. A level opens when the one
before it is finished, and replaying can only improve a score.

Over a ladder this long, two things needed managing on purpose. *Variety*: a
country used in the last five levels sits out, and repeat use is discounted,
so the best-connected countries don't come round every few levels (a third of
levels reused one before this rule; 8% do now, where the curve left no
alternative). *Geography*: the Americas get their share of every level whose
route length they can support. They can't support many — 196 routes in all,
none longer than 10 moves — so they come out at 6% of levels against 15% of
countries, up from 2.8% left to chance. Wherever a fair map and a smooth
difficulty curve conflict, the curve wins: a 2-move level dropped into a run of
4-move ones reads as a mistake.

A handful of countries never appear, for structural reasons rather than
oversight. The UK, Ireland, Haiti and the Dominican Republic share their
islands with only one other country, so no route of two or more moves exists.
Small, central countries — much of Central America and the Gulf — are obscure
enough that the curve only admits them late, by which point routes are too long
to start or end there.

Recognisability is scored from population (60%), land area (25%) and number of
land neighbours (15%) — a big country with many borders gets met often even
when few people live there. Early levels draw only from the top of that
ranking and the pool widens as the ladder climbs. The ladder is built at build
time by `npm run build:campaign` into `src/data/campaign.generated.json`, so it
never shifts under a player mid-climb.

*Levels 1001–2000* came later, and the first thousand are frozen in
`scripts/data/campaign-part-one.json` so they could not shift when they did.
By level 1000 every country is in play and routes are already twelve moves, so
making each level longer than the last would have turned a thousand more into
one long slog. Instead they come in waves of 100: each climbs from a middling
route to a long one, the first wave running 6 to 12 moves and the last 9 to 14,
with a final run of the longest routes there are. Level 2000 is the longest
walk on the map: Lesotho to Papua New Guinea, 18 moves. No pair of countries is
used twice in the whole ladder, and no country appears more than about 30 times
in the second thousand (long routes need far-apart ends, and left alone
Eswatini and Lesotho came round every 25 levels). The Americas can only give
33 routes long enough, and get all of them.

**Continent tours** — five short themed runs of land levels, each ending in a
passport badge: Europe (30 levels), Africa (30), Asia (30), The Americas (25,
Canada to Argentina: South America alone is too compact, every route there is
two or three moves) and The Silk Road (20, every level from Europe into Asia).
Every start and destination is in the tour's region, territories never; each
opens on a hand-picked pair everyone knows (Spain to Italy, South Africa to
Zambia, India to Thailand, the US to Guatemala, Greece to Iran) and climbs to
the region's longest routes, drawing only on its better-known half for the
first third. Levels open one at a time, like the campaign's, and finishing the
last earns the badge, dated, on the result card, the tours screen and a page of
the passport. Built once by `npm run build:tours` into
`src/data/tours.generated.json`; once shipped, a tour's levels must not change,
so add tours rather than rebuilding old ones. Reset all progress clears them.

**Random** and **Flight** — both open the same sheet, differing only in which
mode it starts on: they are the same game with a different rule, and two
sheets that drifted apart would be worse than one. The sheet also offers random
Visa Denied games. Pick how you travel, pick
how far, and go. The difficulty bands shown change with the mode, because they
genuinely differ — a hard walk is 5–7 moves and a hard flight is 6–8.

The sheet is the only place difficulty is chosen -- Settings does not have
it -- and it opens on whatever you picked last. "New game" after a finished
game keeps the same mode and difficulty rather than asking again.

**How flight mode works** — hub airports on top of the land borders, which
opens up every island the land rules shut out. The rule fits in one line and
the sheet says it before you start:

- cross borders on foot as usual;
- the nearest sea crossing counts too (Dover to Calais, Alaska to Russia);
- from any **hub** you can fly to any other hub.

The 18 hubs are well-known countries with a big international airport, spread
so every region has one in reach: the United States, Canada, Mexico, Brazil,
Argentina, the UK, France, Germany, Türkiye, Egypt, South Africa, Kenya, the
UAE, India, China, Japan, Singapore and Australia. They are marked with a plane
on the map. The list lives in `scripts/build-country-data.ts`.

*Sea crossings* are measured between real coastlines, not invented: the United
States reaches Russia because the Bering Strait is 113km wide, Britain reaches
France across 47km of Channel, and a landlocked country has none at all. Each
country gets its three nearest crossings under 2000km, and the pairing is
always two-way. A segment only counts if it is open water the whole way,
anchored at sea on both ends. Without that last part France's nearest
non-neighbour is Austria — 143km away with Switzerland in between — and
landlocked Andorra ends up with a route to Malta. Only the nearest crossing
carries over into flight mode, so a country on a busy sea does not get a dozen
short hops.

A few island groups can reach neither a hub nor a crossing to one, so one of
them flies to the hub a player would expect, chosen by hand: the Caribbean
islands and French Polynesia to the United States, Micronesia and Guam to
Japan, and New Zealand, Fiji, Samoa, Tonga and Kiribati to Australia
(`STRANDED_LINKS`). The build fails if a new stranded group appears without an
entry, or an entry stops being needed.

Hubs replaced an earlier network of random long-haul routes. Those could not
be guessed (the UK flew to Grenada and Laos, Australia to Luxembourg) and they
shrank the world so far that 96% of games were two or three moves, won by
spotting a lucky flight rather than by knowing the map. With hubs most
journeys are three to five moves, and the skill is walking to the right hub.
Flight games are also only handed out where every best route takes a flight,
so the mode is never a land game in disguise.

The departures board shows where you can fly from where you stand: the sea
crossing, and every hub when you are in one. Land borders stay hidden; working
those out is still the game.

**Visa Denied** — a land game with some borders closed. Each game closes 1, 2
or 3 countries (easy, medium, hard), every one of them on a shortest route that
was still open, and each closure must make the journey longer: a closure
nobody would have walked through is no obstacle. Countries with many borders
are likelier to be closed, because they are the shortcuts — from Europe to
Asia, 73% of best routes run through Russia or China, and those two are the
most-closed countries. A closure that would leave no way through at all (with
Russia and China closed, Mongolia and both Koreas are cut off by land) is never
chosen, and the start, the destination and territories are never closed.

The closed countries are shaded red with a no-entry sign, listed under the
route at the top, and labelled "Visa denied" in the list. Trying one counts as
a wrong turn: the explorer hops up to the border, two border officers pop up
with their hands up, and they throw him back, spinning, into the country he
came from (`src/ui/map/Refusal.tsx`; just the message with reduce motion on).
Hints, the par and the best route on the result card all go round the closed
borders.

The menu's Visa Denied button opens **the Visa Denied campaign**: 1000 fixed
levels that open one at a time, like the campaign's. Its progress is kept
apart from the campaign's, and its results share without the route, like every
other fixed level. Random Visa Denied games are still in the Random sheet.

*Levels 1–100* climb three ways at once: one closed border for levels 1–25,
two to 60, three to 90 and four to 100; start and destination three borders
apart at first and eight by the end, before the closures; and countries
everyone knows first. Level 1, chosen by hand, is France to Ukraine with
Germany closed. They are frozen as they shipped in
`scripts/data/visa-campaign-part-one.json`.

*Levels 101–1000* come in nine waves of 100. Each wave climbs on its own, from
fewer closures on a shorter journey to more on a longer one, and both ends rise
from wave to wave. Journeys average about 9 moves in the first wave and 13 in
the last; closures about 3 a level in the first three waves and nearly 4 after,
up to 5.
Levels take turns between Europe, Asia, Africa, the whole map and the
Americas, because left to distance alone nearly every long journey crosses
from Africa or Europe into Asia through the same few countries. For the same
reason no country is closed again within four levels or in more than about a
tenth of all levels, unless nothing else will do. The Americas get few levels
in the end: their one long chain of countries leaves little room to close
anything, so their turn usually passes to the whole map.

No journey and, after level 100, no set of closures is used twice, and no
level is longer than 14 moves. Built by `npm run build:visa` into
`src/data/visa-campaign.generated.json`; it takes several minutes. Shipped
levels must never change, so to add more, freeze what has shipped as a new
part and build on after it.

**Daily challenge** — the same start and destination for every player, once a
day. From 12 November 2026 every other daily is a **Visa Denied** one: the
same journey for everyone with the same borders closed, chosen just as a
random Visa Denied game's are. The menu says so ("Daily challenge · Visa
Denied"), and so do the game, the result card and the share. It is still the
daily in every other way: one a day, the streak, the spoiler-free share.
Days before then keep exactly the puzzles they had (`VISA_DAILY_FROM` in
`src/core/daily.ts`; a test holds them to it). Players on an app version from
before this change still get an ordinary daily on those days, so share the
date with friends on the same version.

## How a random game is generated

1. Pick a starting country, weighted so larger and more recognisable countries
   come up more often.
2. Compute BFS distances from it over the land graph.
3. Pick a destination at a distance inside the requested difficulty band.
4. Store the shortest route length for scoring. The player never sees it.

| Difficulty | Moves (land) | Moves (flight) |
| --- | --- | --- |
| Easy | 2 | 2–3 |
| Medium | 3–4 | 4–5 |
| Hard | 5–7 | 6–8 |

Every generated game is solvable by construction, because the destination is
chosen from countries already known to be reachable. Easy is pinned to exactly
two moves so a game never opens with the destination already next door.

Flight mode gets its own bands because hub flights reshape the distances:
most flight journeys are three to five moves, and a hard one walks a long way
to or from a hub.

The **daily challenge** is a pure function of the calendar date: the same date
produces the same start and destination for every player on every device, with
no backend. Results are stored locally and a day can only be played once.

## Project layout

See [ARCHITECTURE.md](ARCHITECTURE.md) for the reasoning. In brief:

```
src/core/     Pure TypeScript rules — no React, no React Native
src/data/     Generated country dataset
src/ui/       Map, components and screens
scripts/      Build-time data generation
tests/        Vitest suites against src/core
```

## Licence

Code is MIT (see [LICENSE](LICENSE)). Country geometry comes from
[Natural Earth](https://www.naturalearthdata.com/), which is in the public
domain. Flag artwork is from
[`country-flag-icons`](https://github.com/catamphetamine/country-flag-icons)
(MIT, copyright @catamphetamine), credited in `src/data/flags.generated.json`.
