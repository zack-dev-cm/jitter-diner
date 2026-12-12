# Jitter Diner

**Can your Wi-Fi deliver soup?** Miso has roller skates, a full bowl and ten seconds to reach the last booth. A spike in response time lifts the diner floor. You have 2.25 seconds of lid time.

[**Play in your browser**](https://zack-dev-cm.github.io/jitter-diner/) · [Beat the 81% replay](https://zack-dev-cm.github.io/jitter-diner/#run=JD1-EAAlAB8APgDtACwAJgA8AGsAOAAnAagAQAAqAHsAJwAmAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD8__________________8DAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAk7k) · [Download the offline game](https://github.com/zack-dev-cm/jitter-diner/releases/download/v1.0.2/Jitter-Diner.html) · [14-second demo (MP4)](https://github.com/zack-dev-cm/jitter-diner/releases/download/v1.0.2/Jitter-Diner-demo.mp4)

![The same 424 ms bump twice. The first run spills soup. The second keeps a full bowl under the lid.](docs/preview.webp)

*The same 424 ms hill, twice. Leave the bowl open and 81% makes it to the table. Cover it and every drop arrives.*

## First order

1. Press **Serve soup**. Miso skates automatically.
2. **Next 237 ms** shows the response time that makes the first hill. Wait for **Cover!** and hold **Space**, **Z**, the **Hold lid** button or the scene. A mint check means the bowl is sealed. Let go at **Release!** when the marker leaves the amber stripes. Save lid time for the next hill.
3. Get at least **90%** of the soup to Pepper. On Café rush, letting both hills go by without covering delivers 75%. Two well-timed holds deliver 100%.

**P** pauses or resumes. **Esc** pauses or closes a menu. Leaving the tab pauses the run and clears the lid. In **How to play**, switch to tap-to-cover, reduce motion or slow down for practice. Sound starts off.

## Try this

- **Finish the night shift.** Collect five stamps, from Café rush to Sunrise club. The daily special changes at midnight UTC. Standard orders and daily bests are local to your browser.
- **Play a bad connection.** Choose **Your own Wi-Fi** or **Use my timings**. Paste the two lines below separately. The first route stays flat. The second has a single 424 ms spike. You can also add a fictional spike before starting. Flat routes, routes without a useful cover window and practice speed leave records unchanged.

```text
310 310 310 310 310 310 310 310 310 310 310 310 310 310 310 310
36 32 37 33 35 31 36 424 34 34 33 34 30 38 32 37
```

- **Read the receipt.** White marks show the hilltops on both bars. If your mint bar ends before the mark, hold longer. If it starts after the mark, press sooner. **Both sides** means you lost soup before closing the lid and after opening it again. The receipt highlights the biggest spill and can show how much you’d save by shifting a hold without using extra lid time. Open **Details** for the readings and lid time. You can watch your replay or save a 1080 × 1350 PNG.
- **Challenge someone.** After a scored run, copy the challenge. On a local file or localhost, the other player pastes the `JD1-` code into **Enter a challenge**. On a public host a link opens the same run. Use **Show replay code** or **Show replay link** to see the whole string if needed. Watch it, then try to beat it. Turn off practice speed to compete. When you paste a different challenge, the game clears the old link. Reloading after that paste returns you to Café rush. Two 100% deliveries are decided by the shorter lid time, down to one simulation tick.

[Phone layout](docs/phone.png) · [Shift complete](docs/shift.png) · [Timing advice](docs/timing.png) · [Sample receipt](docs/receipt.png) · [Test report and TinyTroupe reviews](docs/QA.md)

## What changed in playtesting

In **1.0.2** a 50 ms tap between frames closes the lid for six ticks at normal speed. The old game could miss the tap entirely. A hold from 1.250 to 1.700 seconds also records the same 54 ticks at 40, 50 and 100 frames per second. [Compare the same tap](https://zack-dev-cm.github.io/jitter-diner/playtest.html#tapCase) or [see the timing tests](docs/QA.md#what-changed-in-102).

Try pasting `575 120 40 800 85 575 40 800`. In version 1.0.0, letting all four hills go by scored 61% and passed. Following every stripe scored 57% and failed. In **1.0.1** the stripes on this route extend farther down each hill. The goal is 66%, and four precise holds deliver 69%. Moving the second hold 0.1 seconds later delivers 70%. [See the six fixes and test results](docs/QA.md#what-changed-in-101).

The second order used to stop every one of 250 simulated runs with a 450 ms response and ±70 ms variation. After moving the cue earlier and adjusting the goal, 247 passed. The [interactive playtest report](https://zack-dev-cm.github.io/jitter-diner/playtest.html) lets you change the simulated response time, compare the phone receipts and read three TinyTroupe reviewers’ critiques. The figures describe scripted trials. Human completion rates remain unknown.

## Where the hills come from

The five orders use authored timings. You can supply 8–24 numbers in milliseconds, from 0 to 60000. Values are rounded to whole milliseconds. Each reading above the median becomes a hill. Its height tapers off at 110 scene pixels. Slope changes rock the tray. The lid seals the bowl and damps its motion. The simulation advances at 120 ticks per second, including 1,200 travel ticks and at most 270 covered ticks.

Opening the file offline makes no web requests. When hosted, **Sample this host** makes 16 small requests to the adjacent `tick.txt` only after you ask. Timings include browser, server and network delay along that path. A server running on your own computer measures a local trip. You can cancel sampling.

The game has no account, analytics or score server. The browser can store standard order IDs, best and last percentages, and one daily record. With storage available, tabs on the same site share high scores. Finishing an old daily order keeps the newer result. Custom traces stay in the tab. A challenge you copy includes the exact timing readings, packed lid movements and an error-detection checksum. The receiving browser computes the score. The code is readable and editable, so use it for friendly competition. A shared receipt shows the median and peak.

## Run or change it

The [offline kit](https://github.com/zack-dev-cm/jitter-diner/releases/download/v1.0.2/Jitter-Diner-kit.zip) includes the game, source, demo and interactive report. You can also open the checked-in [index.html](index.html) directly. For a local HTTP server with the optional sampler, use Node.js 20+.

```sh
npm start
```

Open [the diner on localhost](http://127.0.0.1:4173/). For static hosting, put `index.html` and `tick.txt` beside each other.

To change the game, edit the source, then rebuild.

```sh
npm ci
npm run build
npm test
node tests/clock-sweep.mjs
node scripts/custom-balance.mjs
```

| To change | Look in |
| --- | --- |
| The five orders, daily generator and hill heights | [src/track.js](src/track.js) |
| Tray motion, spills, cover timing and goals | [src/physics.js](src/physics.js) |
| Miso, diners, backdrops and sound | [src/art.js](src/art.js), [src/audio.js](src/audio.js) |
| Input, timing, menus and display | [src/main.js](src/main.js), [src/clock.js](src/clock.js), [src/controls.js](src/controls.js), [src/dialogs.js](src/dialogs.js) |
| Saved scores and stamps | [src/records.js](src/records.js) |
| The share code and receipt | [src/challenges.js](src/challenges.js), [src/receipt.js](src/receipt.js) |
| Layout and accessibility | [src/page.html](src/page.html), [src/style.css](src/style.css) |

The [browser tests](docs/QA.md) use Chromium, Firefox and WebKit. The game has no runtime package dependencies. Its illustrations are Canvas paths and the sound is synthesized in the browser. Lilita One, Atkinson Hyperlegible and DM Mono are bundled with their [font licenses](src/fonts/).
