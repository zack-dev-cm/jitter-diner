import {
  orders,
  daily,
  traceSource,
  makeTrack,
  HZ,
  DRIVE,
  FINISH,
  BUDGET,
  clamp,
  roundup,
} from './track.js';
import {
  newRun,
  advance,
  coveredAt,
  forecast,
  cueAt,
  report,
  betterHold,
  segmentLoss,
  zoneResult,
} from './physics.js';
import { createArtist } from './art.js';
import { icon } from './icons.js';
import { bindControls } from './controls.js';
import { setupDialogs } from './dialogs.js';
import { challenge, duel } from './challenges.js';
import { Sound } from './audio.js';
import { createRecords } from './records.js';

const $ = (id) => document.getElementById(id);
const label = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};
const message = (s) => label($('live'), s);
const root = document.body,
  canvas = $('scene'),
  paint = createArtist(canvas);
const sound = new Sound(),
  scores = createRecords();
let mode = 'ready',
  track,
  plan,
  b,
  meta = null,
  friend = null,
  replay = null;
let frame = 0,
  prev = 0,
  stallTime = 0,
  acc = 0,
  held = false,
  idleClock = 0,
  lastCue = '',
  lastZone = -1,
  shownLoss = 0,
  compact = false,
  flashUntil = 0,
  slow = false,
  saveFailed = false;
const readonly = () => mode === 'playing' || mode === 'paused';
const remaining = () => Math.max(0, BUDGET - b.spent);
const locking = () => $('toggle').checked;
const reduced = () => $('reduced').checked;
const timeText = (t) => t.toFixed(2) + 's';
// At 120 Hz two adjacent ticks can round to the same hundredth of a second.
const duelTime = (ticks) => (ticks / HZ).toFixed(3).replace(/0$/, '') + 's';
const activeInput = () => mode === 'playing' && !replay && b.tick < DRIVE && remaining() > 0;
const dayText = (d) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
const pct = (n) => n + '%';
const days = () => daily();
for (const elem of document.querySelectorAll('[data-icon]')) elem.innerHTML = icon(elem.dataset.icon);
const orderButtons = orders.map((item, i) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.route = item.id;
  el.innerHTML =
    '<span class="stamp"></span><span><b>' +
    item.name +
    '</b><small>Goal ' +
    item.goal +
    '%</small></span><span class="high"></span>';
  el.onclick = () => {
    if (!readonly()) {
      dialogs.close();
      choose(makeTrack(item));
    }
  };
  $('orders').append(el);
  return el;
});
$('daily').onclick = () => {
  if (!readonly()) {
    dialogs.close();
    choose(makeTrack(days()));
  }
};
function ticket() {
  let stamps = 0;
  for (const [i, item] of orders.entries()) {
    const button = orderButtons[i],
      best = scores.read(item)?.best,
      earned = best >= item.goal;
    if (earned) stamps++;
    const stamp = button.querySelector('.stamp');
    stamp.classList.toggle('won', earned);
    stamp.innerHTML = earned ? icon('star') : String(i + 1).padStart(2, '0');
    const high = button.querySelector('.high');
    high.textContent = best == null ? '' : pct(best);
    button.setAttribute(
      'aria-description',
      (earned ? 'Served. ' : '') + (best != null ? 'Best ' + pct(best) : 'No score yet.'),
    );
    button.setAttribute('aria-pressed', String(item.id === track.id));
    button.disabled = readonly();
  }
  const special = days();
  const dayBest = scores.read(special)?.best;
  $('daily').disabled = readonly();
  $('daily').setAttribute('aria-pressed', String(special.id === track.id));
  label($('count'), stamps + ' / ' + orders.length);
  label($('date'), dayText(special.day) + ' · ' + special.goal + '% goal');
  label($('dailyBest'), dayBest == null ? '' : pct(dayBest));
  $('dailyBest').className = 'high';
  label(
    $('shiftTip'),
    stamps === orders.length
      ? 'All five served! Try today’s special.'
      : saveFailed
        ? 'This shift is saved in this tab.'
        : 'Hit each goal to stamp the ticket.',
  );
  for (const id of ['openCustom', 'openFriend', 'quickCustom', 'quickFriend', 'menu', 'quiet', 'slow'])
    $(id).disabled = readonly();
  return stamps;
}
function source() {
  return (track.day ? dayText(track.day) + ' UTC · ' : '') + traceSource(track) + '.';
}
function recordText() {
  const before = mode === 'done' ? meta.before : scores.read(track);
  const best = scores.read(track)?.best;
  const lines = [];
  if (friend) lines.push('Friend ' + pct(friend.score) + ' · ' + duelTime(friend.used) + ' lid');
  if (best != null) lines.push('Best ' + pct(best));
  if (before && mode === 'done') lines.push('Previous ' + pct(before.last));
  if (best == null && !friend) lines.push(track.guest + '’s table');
  if (mode !== 'done') lines.push('Peak ' + track.peak + ' ms');
  if (!before && mode === 'done') lines.push('No lid ' + plan.bare + '%');
  if (saveFailed) lines.push('This tab only');
  label($('record'), lines.join('  ·  '));
}
function showGoal() {
  const practice = plan.practice || (mode === 'done' ? meta.practice : $('slow').checked && !replay);
  label(
    $('target'),
    practice
      ? 'Practice'
      : friend
        ? friend.score === 100
          ? 'Match 100%'
          : 'Beat ' + pct(friend.score)
        : 'Goal ' + pct(plan.goal),
  );
}
function setRouteDetails() {
  const index = orders.findIndex((x) => x.id === track.id);
  label(
    $('number'),
    index >= 0
      ? 'Order 0' + (index + 1)
      : friend
        ? 'Duel'
        : track.day
          ? dayText(track.day)
          : plan.practice
            ? 'Practice'
            : 'Special',
  );
  label($('name'), track.name);
  label($('sourceLabel'), source());
  $('zones').replaceChildren(
    ...plan.zones.map((z) => {
      const node = document.createElement('span');
      node.style.left = (z.from / DRIVE) * 100 + '%';
      node.style.width = ((z.to - z.from) / DRIVE) * 100 + '%';
      return node;
    }),
  );
  $('bars').replaceChildren(
    ...track.heights.map((h) => {
      const node = document.createElement('i');
      node.style.height = Math.round(12 + (84 * h) / 110) + '%';
      return node;
    }),
  );
  document.querySelector('.latency').classList.toggle('compact', track.peak > 9999);
}
function choose(t, rival = null) {
  if (readonly()) return;
  cancelAnimationFrame(frame);
  sound.hush();
  // Keep an incoming link on reload. Never leave another player's link
  // active, or put manually pasted timings into browser history.
  if (
    track &&
    location.hash.startsWith('#run=') &&
    (!rival || location.hash !== '#run=' + challenge(t, rival.tape))
  ) {
    try {
      history.replaceState(history.state, '', location.href.split('#')[0]);
    } catch {}
  }
  track = t;
  plan = forecast(t);
  friend = rival;
  meta = null;
  replay = null;
  if (friend) {
    plan.goal = Math.min(100, friend.score + 1);
    // An older replay supplies its own goal even on a route that would
    // now be practice when imported. Flat routes remain unranked.
    plan.practice = plan.bare === 100;
  }
  b = newRun(t);
  resetFeedback();
  setRouteDetails();
  displayMode('ready');
  fit();
  if (document.readyState === 'complete') $('run').focus({ preventScroll: true });
  if ($('theatre').getBoundingClientRect().top < 0) $('theatre').scrollIntoView({ block: 'center' });
  message(track.name + '. ' + $('instruction').textContent);
}
function resetFeedback() {
  held = false;
  lastZone = -1;
  shownLoss = 0;
  flashUntil = 0;
  stallTime = 0;
  lastCue = '';
  $('flash').hidden = true;
  acc = 0;
}
function readyLine() {
  const pre = $('slow').checked ? 'Practice speed. ' : '';
  if (plan.practice)
    return plan.bare === 100
      ? 'Smooth ride. Practice here, or add a spike under Your own Wi-Fi.'
      : 'Practice only. Try different timings for a scored route.';
  if (friend && $('slow').checked) return 'Practice speed. Turn it off to compete with your friend.';
  if (friend)
    return friend.score === 100
      ? 'Match a full bowl with less than ' + duelTime(friend.used) + ' of lid time.'
      : 'Beat ' + friend.score + '% or watch their replay first.';
  const action = locking()
    ? 'Tap the lid on Cover! Tap again to release.'
    : 'Hold the lid on the striped sections.';
  return pre + 'Wi-Fi delays make the hills. ' + action;
}
function displayMode(next) {
  mode = next;
  root.dataset.mode = mode;
  showGoal();
  const finished = mode === 'done';
  const stamps = ticket();
  $('holdscreen').hidden = mode !== 'paused';
  $('playing').hidden = finished;
  $('finish').hidden = !finished;
  $('run').disabled = mode === 'paused';
  label($('startText'), mode === 'playing' ? 'Pause' : mode === 'paused' ? 'On hold' : 'Serve soup');
  $('run').querySelector('[data-icon]').innerHTML = icon(mode === 'playing' ? 'pause' : 'play');
  $('watch').hidden = !friend || readonly();
  label($('watch'), 'Watch their replay');
  if (mode === 'ready') label($('instruction'), readyLine());
  else if (mode === 'playing')
    label(
      $('instruction'),
      replay
        ? 'Watching a replay. Controls follow the recorded run.'
        : (slow ? 'Practice speed. ' : '') +
            (locking()
              ? 'Tap on the stripes. Tap again to release.'
              : 'Hold the lid, scene or Space on the stripes. Release between bumps.'),
    );
  else if (mode === 'paused') {
    label($('pausedText'), timeText(remaining() / HZ) + ' of lid left · ' + pct(roundup(b)) + ' soup');
    label($('cancelOrder'), replay ? 'Exit replay' : 'End run');
    label($('instruction'), 'Paused. Resume when you’re ready.');
  } else showResult(stamps);
  recordText();
  updateHUD();
  scheduleIdle();
}
function coverUI() {
  const closed = !!((held && activeInput()) || (replay && b.steady && mode === 'playing'));
  root.dataset.covered = String(closed);
  $('lid').disabled = !activeInput();
  $('lid').setAttribute('aria-pressed', String(closed));
  label(
    $('coverText'),
    replay
      ? 'Replay'
      : !remaining()
        ? 'Empty'
        : locking()
          ? closed
            ? 'Tap open'
            : 'Tap lid'
          : closed
            ? 'Covered'
            : 'Hold lid',
  );
  label($('fuel'), timeText(remaining() / HZ));
  $('budget').style.transform = 'scaleX(' + remaining() / BUDGET + ')';
}
function updateHUD() {
  if (root.dataset.arriving !== String(b.tick >= DRIVE)) root.dataset.arriving = String(b.tick >= DRIVE);
  const p = roundup(b),
    left = Math.max(0, (DRIVE - b.tick) / HZ);
  label($('percent'), p + '%');
  $('level').style.transform = 'scaleX(' + b.soup / 100 + ')';
  label($('ms'), track.route[b.sample] + ' ms');
  const bars = $('bars').children;
  if ($('bars').dataset.index !== String(b.sample) || b.tick === 0) {
    $('bars').dataset.index = b.sample;
    for (let i = 0; i < bars.length; i++)
      bars[i].className = i < b.sample ? 'past' : i === b.sample ? 'active' : '';
  }
  const fraction = Math.min(1, b.tick / DRIVE) * 100 + '%';
  $('progress').style.width = fraction;
  $('needle').style.left = fraction;
  label($('seconds'), left.toFixed(1) + 's');
  let cue = cueAt(b.tick, plan);
  let signal = cue.phase;
  let phrase = { idle: 'Get ready', ready: 'Get ready', hold: 'Cover!', clear: 'Coast' }[signal];
  if (signal === 'idle') phrase = 'Coast';
  if (mode === 'ready') {
    signal = 'idle';
    phrase =
      plan.practice && plan.bare === 100
        ? 'Smooth'
        : plan.zones.length === 1
          ? '1 bump'
          : plan.zones.length + ' bumps';
  } else if (mode === 'done') {
    signal = 'idle';
    phrase = meta.practice
      ? 'Practice'
      : meta.duel != null
        ? meta.duel > 0
          ? 'You win!'
          : meta.duel === 0
            ? 'Tie!'
            : 'Try again'
        : meta.success
          ? 'Served!'
          : 'Delivered';
  } else if (mode === 'paused') {
    signal = 'idle';
    phrase = 'Paused';
  } else if (b.tick >= DRIVE) {
    signal = 'clear';
    phrase = 'Arriving';
  } else if (replay) {
    phrase = b.steady ? 'Covered' : 'Replay';
  } else if (!remaining()) {
    signal = 'empty';
    phrase = 'Lid empty';
  } else if (held && signal !== 'hold') {
    phrase = 'Release!';
    signal = 'release';
  } else if (held) phrase = locking() ? 'Covered' : 'Hold…';
  if (phrase !== lastCue) {
    if (phrase === 'Cover!') sound.cue();
    lastCue = phrase;
    label($('cue'), phrase);
    if (mode === 'playing' && !replay) message(phrase);
  }
  if (root.dataset.cue !== signal) root.dataset.cue = signal;
  coverUI();
  if (b.tick >= flashUntil || (compact && signal === 'hold')) $('flash').hidden = true;
  // Give the action priority over the hill's delay as soon as the stripe begins.
  const approaching =
    cue.next && (mode === 'ready' || (mode === 'playing' && cue.left < HZ * 1.45 && signal !== 'empty'));
  const turn = !replay && (signal === 'hold' || signal === 'release');
  const badge = $('approach');
  badge.hidden = !approaching && !turn;
  if (!badge.hidden) {
    const next = mode === 'ready' ? 'Next ' : '';
    const sealed = turn && held && signal === 'hold';
    label($('incomingPeak'), turn ? (sealed ? 'Covered' : phrase) : next + cue.next.ms + ' ms');
    badge.classList.toggle('now', turn);
    badge.classList.toggle('sealed', sealed);
  }
}

function flash(text, ok, duration = 0.69) {
  $('flash').hidden = false;
  label($('flash'), text);
  $('flash').classList.toggle('ok', ok);
  flashUntil = b.tick + Math.round(duration * HZ);
}
function bumpFeedback() {
  if (replay) return;
  if (b.spill && $('flash').classList.contains('ok')) flashUntil = 0;
  const z = plan.zones[lastZone + 1];
  if (!z || b.tick < Math.min(z.right, z.at + Math.round(0.54 * HZ))) return;
  // Spills can continue down the back of a hill. Update the running loss,
  // but only celebrate after the entire receipt interval is known.
  const lost = Math.round(segmentLoss(b, z.left, Math.min(b.tick, z.right)));
  if (lost > shownLoss) {
    flash('−' + lost + '% spilled', false);
    shownLoss = lost;
  }
  if (b.tick < z.right) return;
  const result = zoneResult(b, z);
  if (!b.spill && result.lost === 0 && result.closed > 0) flash('Saved!', true);
  lastZone++;
  shownLoss = 0;
}
function draw() {
  if (!b) return;
  paint(b, {
    mode,
    goal: plan.goal,
    zones: plan.zones,
    compact,
    clock: mode === 'ready' ? idleClock : b.t,
    still: reduced(),
    fraction: remaining() / BUDGET,
  });
}
function fit() {
  const rect = $('screen').getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  compact = rect.width < 560;
  const scale = Math.min(2, window.devicePixelRatio || 1, 1536 / rect.width);
  const width = Math.round(rect.width * scale),
    height = Math.round(rect.height * scale);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  draw();
}
let idleFrame,
  prevIdle = 0;
function scheduleIdle() {
  cancelAnimationFrame(idleFrame);
  if (mode !== 'ready' || reduced() || document.hidden || $('dialog').open) return;
  idleFrame = requestAnimationFrame(animateIdle);
}
function animateIdle(t) {
  if (mode !== 'ready' || reduced() || document.hidden || $('dialog').open) return;
  if (t - prevIdle >= 64) {
    prevIdle = t;
    idleClock = t / 1000;
    draw();
  }
  idleFrame = requestAnimationFrame(animateIdle);
}
function resultTip(result) {
  const z = result.worst;
  if (plan.practice)
    return plan.bare === 100
      ? 'A smooth line keeps the bowl full. Try a bumpier order.'
      : 'Practice only. Edit the timings or add a spike for a scored route.';
  if (result.score === 100)
    return b.soup === 100
      ? 'Spotless! Try using less lid next time.'
      : 'Rounded to 100%. You spilled ' +
          (100 - b.soup < 0.05 ? 'under 0.1' : (100 - b.soup).toFixed(1)) +
          '% in total.';
  if (!z || z.lost < 0.5) return 'Small spills add up. Check the receipt for each hill.';
  const when = (z.at / HZ).toFixed(1) + 's';
  const option = betterHold(b, result);
  if (option) {
    const offset =
      (Math.abs(option.shift) / HZ).toFixed(1) + 's ' + (option.shift < 0 ? 'earlier' : 'later');
    return (
      'At ' + when + ', moving your hold ' + offset + ' scored ' + pct(option.score) + ' in replay.'
    );
  }
  const hint =
    {
      'Late press': 'Some soup spilled before you pressed.',
      'Early release': 'The lid opened before the spill ended.',
      'Gap in cover': 'Keep holding over the hill.',
      'Lid empty': 'Release sooner on earlier hills.',
      'No cover': 'Save lid for that bump.',
      'Before press': 'Soup spilled before the lid closed.',
      'After release': 'Soup spilled after you let go.',
    }[z.timing] ?? 'You lost soup before and after the hold.';
  return 'Biggest spill at ' + when + ' (−' + Math.round(z.lost) + '%). ' + hint;
}
function showResult(stamps) {
  const { success } = meta;
  const pending = orders.find((x) => x.id !== track.id && (scores.read(x)?.best ?? -1) < x.goal);
  let verdict = meta.practice ? 'Practice' : success ? 'Served!' : 'Delivered';
  if (!meta.practice && success && stamps === orders.length && orders.some((x) => x.id === track.id))
    verdict = 'Shift complete!';
  if (meta.duel != null) {
    const result = meta.duel;
    verdict = result > 0 ? 'You win!' : result < 0 ? 'Try again' : 'Tie!';
  }
  label($('verdict'), verdict + ' · ' + meta.score + '%');
  $('verdict').parentNode.classList.toggle('win', success);
  label(
    $('delta'),
    meta.change > 0
      ? '+' + meta.change + ' points vs no lid'
      : meta.change < 0
        ? meta.change + ' vs no lid'
        : 'No lid · ' + plan.bare + '%',
  );
  if (meta.duel != null && meta.score === 100 && friend.score === 100)
    label($('delta'), 'Lid ' + duelTime(b.spent) + ' vs ' + duelTime(friend.used));
  label($('instruction'), meta.tip);
  const orderIndex = orders.findIndex((o) => o.id === track.id);
  const destination =
    stamps === orders.length && orderIndex !== -1 && success
      ? days()
      : orderIndex !== -1 && orderIndex < orders.length - 1
        ? orders[orderIndex + 1]
        : pending || orders[0];
  $('next').textContent = destination.day ? 'Daily special' : 'Next order →';
  $('next').onclick = () => choose(makeTrack(destination.day ? days() : destination));
  $('send').hidden = meta.practice;
  $('again').className = success ? 'plain' : 'primary';
  $('next').className = success ? 'mint' : 'plain';
}
function complete() {
  cancelAnimationFrame(frame);
  if (replay) {
    exitReplay();
    return;
  }
  const before = scores.read(track);
  meta = { ...report(b, plan), before, practice: slow || plan.practice };
  meta.duel = friend && !meta.practice ? duel(meta.score, b.spent, friend) : null;
  meta.success = meta.duel == null ? meta.score >= plan.goal : meta.duel > 0;
  meta.tip = resultTip(meta);
  if (meta.duel != null && meta.score === 100 && friend.score === 100) {
    meta.tip = meta.success
      ? 'Both scored 100%. You used less lid!'
      : 'Both scored 100%. Use less than ' + duelTime(friend.used) + ' of lid time to win.';
  }
  if (!meta.practice && !scores.record(track, meta.score)) saveFailed = true;
  sound.end(meta.success);
  held = false;
  flashUntil = 0;
  displayMode('done');
  clear();
  draw();
  message($('verdict').textContent + '. ' + meta.tip);
}
function runFrame(now) {
  if (mode !== 'playing') return;
  const elapsed = Math.max(0, now - prev);
  // Do not consume a player's reaction time while a tab or machine is stalled.
  if (elapsed > 145) {
    // A skipped window is never charged to either the skater or the lid.
    stallTime += elapsed;
    prev = now;
    if (stallTime >= 900) {
      pause();
      return;
    }
    frame = requestAnimationFrame(runFrame);
    return;
  }
  stallTime = 0;
  acc += (Math.min(elapsed, 125) * HZ * (slow ? 0.65 : 1)) / 1000;
  prev = now;
  const initial = b.soup;
  while (acc >= 1 && b.tick < FINISH) {
    advance(b, replay ? coveredAt(replay.tape, b.tick) : held, !reduced());
    acc -= 1;
  }
  if (b.tick >= FINISH) {
    complete();
    return;
  }
  sound.step(b.t, b.soup < initial - 0.035);
  bumpFeedback();
  updateHUD();
  draw();
  frame = requestAnimationFrame(runFrame);
}
function start() {
  if (readonly() || $('dialog').open) return;
  sound.hush();
  clear();
  resetFeedback();
  b = newRun(track);
  slow = $('slow').checked && !replay;
  displayMode('playing');
  draw();
  prev = performance.now();
  if (!replay) sound.note(460, 0.16, 0.055, 800);
  frame = requestAnimationFrame(runFrame);
}
function pause() {
  if (mode !== 'playing') return;
  cancelAnimationFrame(frame);
  sound.hush();
  held = false;
  displayMode('paused');
  clear();
  draw();
  $('resume').focus({ preventScroll: true });
  message('Paused. Resume or end this run.');
}
function resume() {
  if (mode !== 'paused' || $('dialog').open) return;
  displayMode('playing');
  $('run').focus({ preventScroll: true });
  prev = performance.now();
  stallTime = 0;
  frame = requestAnimationFrame(runFrame);
}
function exitReplay() {
  cancelAnimationFrame(frame);
  sound.hush();
  const back = replay.back;
  replay = null;
  b = back.b;
  meta = back.meta;
  slow = back.slow;
  clear();
  resetFeedback();
  displayMode(back.mode);
  draw();
  message('Replay finished.');
}
function watch(theirs) {
  if (readonly() || $('dialog').open) return;
  const tape = theirs ? friend?.tape : b.tape;
  if (!tape) return;
  replay = { tape, back: { mode, b, meta, slow } };
  start();
}
function modeClick() {
  if (mode === 'playing') pause();
  else if (mode === 'paused') resume();
  else start();
}
$('run').onclick = modeClick;
$('again').onclick = start;
$('watch').onclick = () => watch(true);
$('resume').onclick = resume;
$('cancelOrder').onclick = () => {
  if (replay) {
    exitReplay();
    return;
  }
  mode = 'ready';
  choose(track, friend);
};
const clear = bindControls({
  screen: $('screen'),
  lid: $('lid'),
  mode: () => mode,
  allowsInput: activeInput,
  pausedByUser: modeClick,
  interrupt: pause,
  change(on) {
    if (on && activeInput()) {
      if (!held) sound.close();
      held = true;
    } else held = false;
    if (b) coverUI();
  },
  toggle: locking,
  modal: () => $('dialog').open,
});
const dialogs = setupDialogs({
  choose,
  snapshot: () => ({ b, track, plan, meta }),
  pause,
  watch,
  refresh: ticket,
});
$('dialog').addEventListener('close', () => {
  fit();
  scheduleIdle();
});
$('sound').onclick = async () => {
  const requested = !sound.enabled;
  const on = await sound.set(requested);
  const btn = $('sound');
  btn.querySelector('[data-icon]').innerHTML = icon(on ? 'sound' : 'silent');
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  label(btn.querySelector('.tooltext'), on ? 'Sound on' : 'Sound off');
  if (requested && !on) {
    label($('instruction'), 'Audio unavailable. You can still play in silence.');
    message('Audio unavailable.');
  }
};
$('sound').querySelector('[data-icon]').innerHTML = icon('silent');
$('reduced').checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
for (const id of ['toggle', 'reduced', 'slow'])
  $(id).onchange = () => {
    clear();
    showGoal();
    if (mode === 'ready') label($('instruction'), readyLine());
    updateHUD();
    scheduleIdle();
    draw();
  };
const fitObserver = new ResizeObserver(fit);
fitObserver.observe($('screen'));
window.addEventListener('resize', fit);
function refreshScores() {
  ticket();
  recordText();
}
window.addEventListener('storage', (event) => {
  if (scores.sync(event)) refreshScores();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    refreshScores();
    scheduleIdle();
  }
});
document.fonts.ready.then(fit);
choose(makeTrack(orders[0]));
function joinFromURL() {
  if (!location.hash.startsWith('#run=')) return;
  if (readonly()) {
    pause();
    message('Finish the current order before loading a different challenge.');
    return;
  }
  dialogs.accept(location.hash.slice(5));
}
joinFromURL();
window.addEventListener('hashchange', joinFromURL);
