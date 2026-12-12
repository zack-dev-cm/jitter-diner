import { makeTrack, quiet, custom, bump, parseTrace, HZ, DRIVE, traceSource } from './track.js';
import { decode, challenge, shareValue } from './challenges.js';
import { sampleHost } from './probe.js';
import { saveReceipt } from './receipt.js';
const $ = (id) => document.getElementById(id);
const titles = {
  custom: 'Your own Wi-Fi',
  friend: 'Enter a challenge',
  report: 'Your receipt',
  share: 'Challenge a friend',
  menu: 'Night shift',
  help: 'How to play',
};

export function setupDialogs({ choose, snapshot, pause, watch, refresh }) {
  const dialog = $('dialog'),
    ticket = $('ticket');
  let active,
    probe = null,
    origin = 'paste',
    copied = false;
  function halt() {
    if (!probe) return;
    probe.abort();
    probe = null;
    setBusy(false);
  }
  function clean() {
    halt();
    if (ticket.parentNode !== $('side')) $('side').append(ticket);
    active = null;
  }
  function close() {
    if (dialog.open) dialog.close();
    clean();
  }
  function open(which) {
    if (dialog.open) close();
    pause();
    active = which;
    $('dialogtitle').textContent = titles[which];
    for (const pane of document.querySelectorAll('.pane')) pane.hidden = pane.id !== which + 'Pane';
    if (which === 'menu') $('menuPane').append(ticket);
    if (which === 'custom') $('traceStatus').textContent = '';
    if (which === 'friend') $('friendStatus').textContent = '';
    dialog.showModal();
    dialog.scrollTop = 0;
    $('close').focus({ preventScroll: true });
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientY < b.top || e.clientX > b.right || e.clientY > b.bottom) close();
  });
  $('close').onclick = close;
  $('menu').onclick = () => {
    refresh();
    open('menu');
  };
  $('help').onclick = () => open('help');
  $('quiet').onclick = () => {
    close();
    choose(makeTrack(quiet));
  };
  $('quickCustom').onclick = $('openCustom').onclick = () => open('custom');
  $('quickFriend').onclick = $('openFriend').onclick = () => open('friend');
  function setBusy(busy) {
    for (const id of ['load', 'trace', 'spike', 'useCurrent']) $(id).disabled = busy;
    $('sample').textContent = busy ? 'Stop sampling' : 'Sample this host';
  }
  const network = /^https?:$/.test(location.protocol);
  $('hosted').hidden = !network;
  $('offline').hidden = network;
  $('trace').oninput = () => {
    origin = 'paste';
    $('traceStatus').textContent = '';
  };
  $('useCurrent').onclick = () => {
    const { track } = snapshot();
    $('trace').value = track.values.join(' ');
    origin = 'paste';
    $('traceStatus').textContent = 'Loaded ' + track.name + '. Edit the readings or add a spike.';
  };
  $('sample').onclick = async () => {
    if (probe) {
      halt();
      $('traceStatus').textContent = 'Sampling cancelled.';
      return;
    }
    const myProbe = new AbortController();
    probe = myProbe;
    setBusy(true);
    try {
      const values = await sampleHost({
        base: location.href,
        signal: myProbe.signal,
        progress: (i) => ($('traceStatus').textContent = 'Sampling this host… ' + (i + 1) + ' of 16.'),
      });
      if (probe !== myProbe) return;
      $('trace').value = values.join(' ');
      origin = 'sample';
      $('traceStatus').textContent = '16 readings ready. Choose Use timings to play.';
    } catch (e) {
      if (myProbe === probe) $('traceStatus').textContent = e.message;
    } finally {
      if (myProbe === probe) {
        probe = null;
        setBusy(false);
      }
    }
  };
  $('spike').onclick = () => {
    try {
      const old = makeTrack(custom(parseTrace($('trace').value)));
      const spiked = makeTrack(bump(old));
      origin = 'spike';
      $('trace').value = spiked.values.join(' ');
      $('traceStatus').textContent =
        'Added a fictional bump. New median ' + spiked.median + ' ms. Choose Use timings to play.';
    } catch (e) {
      $('traceStatus').textContent = e.message;
    }
  };
  $('load').onclick = () => {
    try {
      const t = makeTrack(custom(parseTrace($('trace').value), origin));
      close();
      choose(t);
    } catch (e) {
      $('traceStatus').textContent = e.message;
    }
  };
  function accept(s) {
    let friend;
    try {
      friend = decode(s);
    } catch (e) {
      if (active !== 'friend') open('friend');
      $('friendStatus').textContent = e.message;
      return;
    }
    close();
    choose(friend.track, friend);
  }
  $('accept').onclick = () => accept($('incoming').value);
  function share() {
    const { b, track, meta } = snapshot();
    const token = shareValue(location, challenge(track, b.tape));
    const link = token.startsWith('http');
    $('outgoing').value = token;
    $('shareText').textContent =
      'I delivered ' +
      meta.score +
      '% on ' +
      track.name +
      ' (' +
      traceSource(track) +
      '). Can you ' +
      (meta.score === 100 ? 'match it using less lid?' : 'beat it?');
    $('reveal').open = false;
    $('sendLabel').textContent = link ? 'Show replay link' : 'Show replay code';
    $('copy').textContent = link ? 'Copy link' : 'Copy code';
    $('copyStatus').textContent = link
      ? 'Send this link to open the same route.'
      : 'Open the game on another device. Choose Enter a challenge and paste the code.';
    copied = false;
    open('share');
  }
  $('send').onclick = share;
  $('copy').onclick = async () => {
    const field = $('outgoing');
    try {
      await navigator.clipboard.writeText(field.value);
      copied = true;
    } catch {
      $('reveal').open = true;
      field.focus();
      field.select();
      field.setSelectionRange(0, field.value.length);
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }
    $('copyStatus').textContent = copied
      ? 'Copied. Share it with a friend.'
      : 'Text selected. Use your device’s Copy command.';
  };
  $('save2').onclick = $('save').onclick = async () => {
    const { b, plan, meta } = snapshot();
    const status = active === 'share' ? $('copyStatus') : $('saveStatus');
    try {
      await saveReceipt(b, plan, meta);
      status.textContent = 'PNG prepared. Check your downloads.';
    } catch {
      status.textContent = 'Couldn’t save the PNG. Try a screenshot instead.';
    }
  };
  function timingRow(id, spans, zones) {
    const strip = $(id);
    strip.replaceChildren(
      ...spans.map(({ from, to }) => {
        const part = document.createElement('i');
        part.style.left = (from / DRIVE) * 100 + '%';
        part.style.width = ((to - from) / DRIVE) * 100 + '%';
        return part;
      }),
      ...zones.map(({ at }) => {
        const marker = document.createElement('span');
        marker.className = 'crestMark';
        marker.style.left = (at / DRIVE) * 100 + '%';
        return marker;
      }),
    );
    strip.setAttribute('role', 'img');
    strip.setAttribute(
      'aria-label',
      spans.length
        ? spans
            .map(({ from, to }) => (from / HZ).toFixed(2) + ' to ' + (to / HZ).toFixed(2) + ' seconds')
            .join(', ')
        : 'No holds',
    );
  }
  $('report').onclick = () => {
    const { track, b, plan, meta } = snapshot();
    $('saveStatus').textContent = '';
    const previous = meta.before ? ' · Previous ' + meta.before.last + '%' : '';
    $('reportScore').textContent = meta.score + '% delivered';
    $('advice').textContent = meta.tip;
    $('moreStats').open = false;
    $('routeInfo').textContent = traceSource(track) + ' · Details';
    $('receiptStats').innerHTML =
      track.name +
      (meta.practice ? ' · Practice' : ' · Goal ' + plan.goal + '%') +
      previous +
      '<br>Without lid ' +
      plan.bare +
      '% · Lid used ' +
      (b.spent / HZ).toFixed(meta.duel != null ? 3 : 2) +
      's<br>Median ' +
      track.median +
      ' ms · Peak ' +
      track.peak +
      ' ms';
    $('timingReview').hidden = !meta.losses.length;
    timingRow('suggested', plan.zones, plan.zones);
    timingRow('actual', meta.holds, plan.zones);
    $('split').innerHTML = meta.losses.length
      ? '<table><thead><tr><th>Bump</th><th>Lid used</th><th>Spilled</th></tr></thead><tbody>' +
        meta.losses
          .map(
            (z) =>
              (z === meta.worst && z.lost > 0
                ? '<tr class="worst"><td><span class="sr">Biggest spill at </span>'
                : '<tr><td>') +
              (z.at / HZ).toFixed(1) +
              's · <span class="reading">' +
              z.ms +
              ' ms</span></td><td>' +
              (z.closed / HZ).toFixed(2) +
              's<small>' +
              z.timing +
              '</small></td><td>' +
              (z.lost > 0 && z.lost < 0.05 ? '&lt;0.1' : z.lost.toFixed(1)) +
              '%</td></tr>',
          )
          .join('') +
        '</tbody></table>'
      : '<p>The run stayed smooth without cover.</p>';
    $('coaching').textContent = meta.losses.length
      ? 'Both sides means soup spilled before and after your hold. The total rounds once, after all hills.'
      : '';
    open('report');
  };
  $('moreStats').ontoggle = () => {
    if (active === 'report' && $('moreStats').open) {
      dialog.scrollTop = dialog.scrollHeight;
    }
  };
  $('replay').onclick = () => {
    close();
    watch(false);
  };
  return { open, close, accept };
}
