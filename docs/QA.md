# Jitter Diner 1.0.0 · Test report

The release game occupies **361,675 bytes**. Open [index.html](../index.html) offline. Its SHA-256 digest is `602606b323f8ff2d1ea7b5b20525d58cf3af8eaad000592490c5fa4247a91bd8`.

**93 automated cases passed without retries** on the release build. This count includes 24 logic checks and 23 scenarios per browser. Additional real-time tests, repeated challenges and simulated play reviews are listed below. The [data file](evidence.json) contains the individual scores, frame measurements, timing sweeps and remaining reviewer concerns.

## What happened on the night shift

| Order | Goal | No cover | Timed cover in the browser | Slower variable inputs, before | Slower variable inputs, release |
| --- | ---: | ---: | ---: | ---: | ---: |
| Café rush | 90% | 75% | 100% | 250/250 | 250/250 |
| Movie night | 84% | 57% | 100% | 0/250 | 247/250 |
| Rain check | 77% | 45% | 90% | 28/250 | 238/250 |
| Last train | 73% | 45% | 81% | 229/250 | 229/250 |
| Sunrise club | 68% | 41% | 76% | 224/250 | 224/250 |

Timed cover used keyboard events 183 ms after the start and end of each suggested window. The last two columns compare a fixed-seed simulation before and after the last timing adjustment. Each press and release has an independent delay sampled uniformly from 380 to 520 ms, rounded to a 120 Hz tick. These scripted trials measure timing tolerance. Human completion rates remain unknown.

The main problem showed up when slower responses made the **second** order harder than the final one. To fix it, the three-hill cue starts four ticks earlier. The goals on orders two and three moved from 88% and 79% to 84% and 77%. Sharing an order preserves the timing cues.

- Each shift order cleared the goal at all 55 fixed offsets from 0 to 450 ms. On orders two through five, every possible starting tick for a single uninterrupted 2.25 s hold fell short.
- The additional 18,750 variable-delay simulations include separate press and release noise, two random seeds and twelve combinations of average delay and spread in the wider sweep. At 450 ± 105 ms the last two orders passed 182 and 203 of 250 trials. Difficulty still depends on how presses and releases vary.
- All 3,653 generated days from January 2026 through December 2035 had distinct timing lists. Every day fell short without input and passed at 0, 12, 22 and 30 ticks of added delay. Arbitrary pasted traces can be much easier or harder.
- In 180 paired trials each smooth 20–60 ms route finished full without cover. Inserting one 424 ms spike caused a spill in all 180. Another 850 extreme or irregular routes round-tripped through the replay format with matching scores and control tapes.

## What the simulated reviewers found

Three Microsoft TinyTroupe personas reviewed each revision independently. Milo focused on phone controls, Inez on animation and visual comedy, and Nour on the game rules, privacy and reliability. They received game captures and a written packet of measurements. They scored ten dimensions from 0–10 for a total out of 100. No human players took part. The reviewers saw still images and measured observations. They did not operate the browsers.

| Revision | Milo | Inez | Nour | Mean |
| --- | ---: | ---: | ---: | ---: |
| Original prototype | 75 | 74 | 75 | 74.7 |
| Playable shift | 90 | 88 | 89 | 89.0 |
| Revised controls | 90 | 88 | 88 | 88.7 |
| Receipt and reactions | 90 | 88 | 89 | 89.0 |
| Balanced shift | 91 | 89 | 90 | 90.0 |
| Phone coaching | 91 | 90 | 90 | 90.3 |
| Release | 90 | 89 | 90 | 89.7 |

### Five roasts that changed the game

> “Turn your phone sideways and this ten-second arcade game becomes a scrolling exercise before you can even reach Serve soup.” — Milo

At 740 × 360 the original controls ended at y = 647. The [landscape layout](shift.png) now keeps the controls beside the scene. The viewport test checks the stage and buttons on 40 sizes in each browser.

> “At the biggest uncovered bump, the percentage meter does more acting than the soup.” — Inez

The new splash clears the rim. Miso leans away from it, and a covered bowl stays sealed. Customers lean over a failed delivery, give a heart for a successful partial bowl and raise both paws for a perfect delivery.

> “Movie night is a nastier reflex test than the finale” — Nour

The variable-delay comparison above drove the final timing adjustment. The striped cue now appears on the floor as well as the timeline. The [receipt](timing.png) puts actual holds under the suggested ones and flags early releases, late presses and empty lid time. The [downloadable PNG](receipt.png) names the source of the readings.

> “The phone receipt explains exactly why I spilled my soup, provided I can squint hard enough to read the autopsy.” — Milo

The phone receipt now opens with the biggest spill and an action to try. The comparison tracks span its full width. White pointers mark each crest on both tracks. The clock below them runs from zero to ten seconds. Details expands to show the extra figures and the explanation of rounding. The challenge form keeps the code collapsed until requested, then reveals and selects it if clipboard access fails.

> “The soup gets a glorious airborne silhouette, but the warning that could save it is competing with enough little numbers to run a stock exchange.” — Inez

The badge beside Miso previews the delay, then changes to **Cover!** during the striped section. It shows a mint check mark and **Covered** once the lid closes. **Release!** means the player can save what remains for the next hill.

### What still needs judgment

No release reviewer reported a blocker. The final mean was **89.7/100**, after **90.3** in the previous round. A difference of two points across three simulated reviewers does not establish a change in player experience.

- Milo and Inez thought a newcomer could mistake **Next 237 ms** for time left to press. It describes the hill. The game keeps the number visible before the stripe so the connection to the floor is easy to see. The timeline says **Get ready** before **Cover!** appears beside Miso. A first-time player on a phone could tell us whether that distinction is clear.
- Inez wanted to see Miso crouch before a steep climb. The still frames show the spill and landing poses. They cannot establish the feel of the motion between them.
- Nour found the labels on the receipt and the ground small in portrait. Alignment, space around the text and automated contrast checks passed. Reading comfort on an actual handset remains untested.

## What ran

| Test | Result |
| --- | --- |
| Node.js 22.23.2 | 24 checks across physics, progression, traces, share codes, receipts, storage and sampling |
| Chromium 160.0.8195.19 | 23/23 browser cases |
| Firefox 162.0 | 23/23 browser cases |
| WebKit 27.2 GTK | 23/23 browser cases on a virtual display |
| Headless WebKit WPE | 15 consecutive challenge cycles in one tab, including an interrupted replay, a full replay and a new score |
| Automated accessibility | No tagged axe violations across ten states in each of the three browsers |
| Dependency audit | No advisories reported by npm for the locked packages at test time |

The browser suite drives the game through the DOM. Most gameplay scenarios advance the browser's animation frame clock in controlled increments. The application exposes no test-only scoring interface. Separate real-time file runs enabled sound and used the browser clock.

| Engine | Input | Score | Average FPS | 95th percentile gap | Largest gap |
| --- | --- | ---: | ---: | ---: | ---: |
| Chromium | Emulated phone touch | 100% | 60 | 17 ms | 17 ms |
| Firefox | Keyboard | 100% | 57 | 33 ms | 34 ms |
| WebKit | Keyboard | 100% | 62 | 18 ms | 25 ms |

These are single real-time runs on a Linux host. No HTTP requests or script errors occurred during the offline rounds. A separate offline challenge traveled from Chromium to Firefox to WebKit and back to Chromium. Every receiving browser reproduced the score and the remaining lid budget. The same inputs also produced identical codes in Chromium and WebKit. An earlier Chromium run included one 350 ms stall and still scored 100%. Earlier builds on this host saw gaps up to 517 ms. A hardware or browser change can change these timings.

## Bugs and regression checks

- **Clipped labels on small screens.** At 320 × 480 the help control lost its icon and live messages overlapped the gauges. Expanding the receipt also left only 3 pixels below its last line. The compact layout now keeps the help icon, moves the spill alert down and scrolls to leave space after the receipt text. An extra Chromium sweep measured 780 visible elements across 60 screen sizes and four states. It found no clipping or overlaps among the gauges and active alerts. The cross-browser checks require aligned timing tracks, correct crest positions and at least 12 pixels under the expanded receipt text at 375 × 760.
- **Missed touch release.** Firefox could let the lid run empty when a tap landed on the changing label. The button owns its pointer events. Regression tests tap at three points and check that the budget stays at 2.25 s after release.
- **Interrupted orders.** Selecting another route could discard a live delivery. Routes now lock for the run. Losing focus pauses and clears all holds. An isolated regular Chrome session switched tabs with Space held, released it elsewhere and returned. The timer stayed at 8.8 s and the budget at 1.77 s until explicit resume.
- **Frame stalls.** A frame gap over 145 ms freezes the simulation for that frame. Stalls totaling 900 ms across consecutive skipped frames trigger pause. Injecting 367 ms just before a cue and again during a hold produced the same challenge bytes as the uninterrupted run.
- **Receipt and challenge consistency.** The original charge limit overshot by a tick. The lid now lasts exactly 270 ticks. Edited traces recompute their median. Full-bowl duels use the shorter cover time, with identical times tied. The verdict, cue and retry button agree. Checksums catch copy mistakes. A player can construct their own codes, so the challenge is suitable for casual competition.
- **Hosting and storage.** Tests cover exactly 16 explicit same-host requests, cancellation, a bad response, blocked audio, denied storage, invalid input, offline play and a 1080 × 1350 receipt download. A hosted sample reflects browser, network and server delay. The game cannot diagnose Wi-Fi quality.

## Known limits

During earlier multi-page runs on this Linux host, the **headless WPE WebKit** process crashed inside its native library. A control process cycling through only blank pages crashed in the same library at the same second. The game was unnecessary to reproduce the runner failure. Its root cause remains unresolved. The full suite therefore ran WebKit GTK on an isolated virtual display, with the separate WPE real-time and long-session checks listed above.

Phone tests used emulated touch and viewport sizes. No physical handset, Safari on an Apple device, screen-reader user or human reaction trial was available. The automated checks cannot establish play comfort or full accessibility.

## Reproduce

Use Node.js 20 or newer. The automated game tests run without a model or a key. The browser tests require the Playwright browser packages and system libraries. Run the following from the project directory after installing the appropriate system dependencies for your machine.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run check
npm run test:live
npm run test:exchange
npm run test:soak
npm run --silent balance
```

On Linux with Xvfb, the release suite used the following configuration. The WebKit setting selects the windowed implementation. Optional `JITTER_WEBKIT_BINARY` points at a local Playwright WebKit launcher if the default location is unavailable.

```sh
JITTER_WEBKIT_HEADED=1 xvfb-run -a -s "-screen 0 1660x1220x24 -nolisten tcp" npm run check
```

On this Linux system, npm 12 skipped the esbuild postinstall step. The platform binary installed from the lockfile worked, and a clean rebuild produced the same SHA-256 digest. The simulated review records in [evidence.json](evidence.json) include the pinned TinyTroupe revision, rubric and the panel's scores for all seven builds.
