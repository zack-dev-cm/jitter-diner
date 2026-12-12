# Jitter Diner 1.0.1 · Test report

The release game occupies **365,481 bytes**. Open [index.html](../index.html) offline. Its SHA-256 digest is `1e966ce75509c6d9f3acb7dda760ba5a52e831f4fae0b2b04db5ab67b3fa89f7`.

**129 automated cases passed without retries** on the release build. This count includes 33 logic checks and 32 scenarios per browser. Additional real-time tests, repeated challenges and simulated play reviews are listed below. The [data file](evidence.json) contains the individual scores, frame measurements, timing sweeps and remaining reviewer concerns.

## What changed in 1.0.1

Six review scenarios failed in all three browsers on version 1.0.0. We ran the same test file against a clean build of 1.0.1. All 18 checks passed. These checks overlap the [expanded regression suite](../tests/review-regressions.spec.mjs) and count only once in the total above.

| What went wrong in 1.0.0 | What the test verifies now |
| --- | --- |
| An old tab erased a perfect score and stamp. | After a second tab scores 100%, a 75% attempt from the first tab leaves the 100% best and stamp intact after reload. The last attempt is 75%. |
| Yesterday’s run overwrote today’s result. | Finishing a 69% run selected before midnight UTC leaves the next day’s 70% in the daily slot. |
| A pasted challenge left the previous opponent in the address bar. | The game drops the obsolete fragment. A pasted code stays in the tab. Reload opens Café rush, while an explicit challenge link still reloads its opponent. |
| A pasted route rewarded doing nothing. | The same eight readings now require a lid press to win. The suggested holds clear the goal. |
| Sunrise club celebrated a hill while soup was still spilling. | The 512 ms hill shows a running loss of 4%, then 5%. The receipt reports 5.0%. A clean hold earns “Saved!” after the interval ends. |
| Slow duels looked competitive until the score appeared. | The goal badge says **Practice** before play. Turning off the slower speed restores the duel target. Practice adds no stamp or shareable result. |

Reload older tabs before playing. Original *JD1-* challenges and saved records remain compatible. A score that an older version already overwrote cannot be recovered.

### A route that used to punish good timing

Paste **575 120 40 800 85 575 40 800** into **Use my timings**. The four new stripes use a combined 268 of the 270 available lid ticks.

| Version | Goal | No cover | Cover every stripe |
| --- | ---: | ---: | ---: |
| 1.0.0 | 61% | 61% pass | 57% miss |
| 1.0.1 | 66% | 61% miss | 69% pass |

The receipt checks whether moving one hold by 0.1 or 0.2 seconds in either direction saves soup. The change has to improve the worst hill and the final score with the same lid budget. In this example, moving the hold at 4.5 seconds **0.1 seconds later** brings the score to **70%**. The original replay stays intact.

The [custom route sweep](../scripts/custom-balance.mjs) uses 500 traces in each of five synthetic groups. For each scored route, the simulation follows the stripes at delays of 0, 12, 22 and 30 ticks. A miss means at least one of the four attempts failed.

| Version | Traces | Practice | Scored | Wins without input | Routes with a miss |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1.0.0 | 2,500 | 222 | 2,278 | 36 | 1 |
| 1.0.1 | 2,500 | 225 | 2,275 | 0 | 0 |

For three difficult routes the search found no useful advantage at all four delays. They now open as practice when imported. A friend’s existing challenge on one of those routes still uses their score. The sweep covers these samples and delays only. It cannot predict a player’s success rate.

### How a 100% score can include a spill

Whole-number scores keep old replays comparable. The receipt highlights the biggest spill and reports finer amounts. Café rush played 33 ticks late loses about 0.097% on the second hill. The score rounds to 100%, while that hill shows **0.1%** and **Before press**. At 32 ticks late the row shows **under 0.1%**. Only zero loss can earn **Saved**. The tests cover 55 offsets on each of the five orders and three receipts at nine screen sizes.

## What happened on the night shift

| Order | Goal | No cover | Timed cover in the browser | Slower variable inputs, before | Slower variable inputs, release |
| --- | ---: | ---: | ---: | ---: | ---: |
| Café rush | 90% | 75% | 100% | 250/250 | 250/250 |
| Movie night | 84% | 57% | 100% | 0/250 | 247/250 |
| Rain check | 77% | 45% | 90% | 28/250 | 238/250 |
| Last train | 73% | 45% | 81% | 229/250 | 229/250 |
| Sunrise club | 68% | 41% | 76% | 224/250 | 224/250 |

Timed cover used keyboard events 183 ms after the start and end of each suggested window. The last two columns compare a simulation with a fixed seed before and after the timing adjustment made for 1.0.0. Each press and release has an independent delay sampled uniformly from 380 to 520 ms, rounded to a 120 Hz tick. These scripted trials measure timing tolerance. Human completion rates remain unknown.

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
| 1.0.0 | 90 | 89 | 90 | 89.7 |
| 1.0.1 scoring and saves | 89 | 87 | 89 | 88.3 |
| 1.0.1 replay advice | 91 | 90 | 89 | 90.0 |
| 1.0.1 | 91 | 88 | 89 | 89.3 |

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

The final simulated panel averaged **89.3/100** and reported no blockers. The last three rounds cover the scoring fixes, advice based on replaying a hold, and the revised small-spill receipts. These are subjective judgments. Differences of a few points do not measure a change in human play.

- **Milo** found the Practice badge clear. At 320 × 480 the receipt scrolls before all the rows are visible. On that screen, the first thing to read is the recommended change above the timing bars.
- **Inez** wanted a distinct handoff animation for finishing the entire shift. An ordinary successful partial delivery and the final successful partial delivery currently share a heart and the same customer line.
- **All three reviewers** found “Both sides” hard to interpret. It means soup spilled before the lid closed and after it opened. An instruction to simply hold longer could spend more lid time than the player has. The correction above the bars uses the same budget.
- **Nour** pointed out that a 0.1 second adjustment occupies just a few pixels on a phone. Frame gaps also make player reaction time hard to judge from a recorded replay. A physical phone trial is still needed.

## What ran

| Test | Result |
| --- | --- |
| Node.js 22.23.2 | 33 checks across physics, progression, traces, share codes, receipts, storage and sampling |
| Chromium 160.0.8195.19 | 32/32 browser cases |
| Firefox 162.0 | 32/32 browser cases |
| WebKit 27.2 GTK | 32/32 browser cases on a virtual display |
| Headless WebKit WPE | 15 consecutive challenge cycles in one tab, including an interrupted replay, a full replay and a new score |
| Automated accessibility | No tagged axe violations across ten states in each of the three browsers |
| Dependency audit | No advisories reported by npm for the locked packages at test time |

The browser suite drives the game through the DOM. Most gameplay scenarios advance the browser's animation frame clock in controlled increments. The application exposes no test-only scoring interface. Separate real-time file runs enabled sound and used the browser clock.

| Engine | Input | Score | Average FPS | 95th percentile gap | Largest gap |
| --- | --- | ---: | ---: | ---: | ---: |
| Chromium | Emulated phone touch | 100% | 58 | 17 ms | 200 ms |
| Firefox | Keyboard | 100% | 60 | 17 ms | 33 ms |
| WebKit | Keyboard | 100% | 59 | 18 ms | 233 ms |

These are single real-time runs on a Linux host. No HTTP requests or script errors occurred during the offline rounds. A separate offline challenge traveled from Chromium to Firefox to WebKit and back to Chromium. Every receiving browser reproduced the score and remaining lid time. Identical controls also produced the same code in Chromium and WebKit.

Six more instrumented games ran while the browser suite was active, three in Chromium and three in Firefox. All six scored 100%. The longest gaps between animation callbacks in the game tab were 420 ms and 725 ms respectively. A separate blank page also paused during some of the Firefox gaps. Other gaps affected only the game tab. The measurements include browser automation callbacks, and the cause remains unresolved.

A small comparison on the preceding build used fresh Chromium sessions. The largest gaps were 21 and 253 ms for 1.0.0, 34 and 225 ms for the build with replay advice, and 18 ms for a simple canvas animation. These observations are too few to compare versions reliably. The game protects the simulation clock during a stall. A player can still see a pause.

## Bugs and regression checks

- **Clipped labels on small screens.** At 320 × 480 the help control lost its icon and live messages overlapped the gauges. Expanding the receipt also left only 3 pixels below its last line. The compact layout now keeps the help icon, moves the spill alert down and scrolls to leave space after the receipt text. Thirty further checks across ten Chromium viewports kept the practice and spill instructions in view. A separate sweep measured 780 visible elements across 60 screen sizes and four states. It found no clipping or overlaps among the gauges and active alerts. The cross-browser checks require aligned timing tracks, correct crest positions and at least 12 pixels under the expanded receipt text at 375 × 760.
- **Missed touch release.** Firefox could let the lid run empty when a tap landed on the changing label. The button owns its pointer events. Regression tests tap at three points and check that the budget stays at 2.25 s after release.
- **Interrupted orders.** Selecting another route could discard a live delivery. Routes now lock for the run. Losing focus pauses and clears all holds. An isolated regular Chrome session switched tabs with Space held, released it elsewhere and returned. The timer stayed at 8.7 s and the budget at 1.77 s until explicit resume.
- **Frame stalls.** A frame gap over 145 ms freezes the simulation for that frame. Stalls totaling 900 ms across consecutive skipped frames trigger pause. We injected 367 ms before a cue, 583 ms on **Cover!**, 367 ms during the first hold and 666 ms during the second. Both the prompt and held state survived their respective pauses. All three engines returned the same challenge bytes and 240 covered ticks as their uninterrupted runs.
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
node scripts/custom-balance.mjs
```

On Linux with Xvfb, the release suite used the following configuration. The WebKit setting selects the windowed implementation. Optional `JITTER_WEBKIT_BINARY` points at a local Playwright WebKit launcher if the default location is unavailable.

```sh
JITTER_WEBKIT_HEADED=1 xvfb-run -a -s "-screen 0 1660x1220x24 -nolisten tcp" npm run check
```

On this Linux system, npm 12 skipped the esbuild postinstall step. The platform binary installed from the lockfile worked, and a clean rebuild produced the same SHA-256 digest. The simulated review records in [evidence.json](evidence.json) include the pinned TinyTroupe revision, rubric and the panel's scores for all ten builds.
