// Pointer capture handles fingers that drift outside the lid. Each active
// input owns its own hold, so releasing a second finger never drops the first.
export function bindControls({
  lid,
  screen,
  mode,
  allowsInput,
  pausedByUser,
  interrupt,
  change,
  toggle,
  modal,
}) {
  const sources = new Set();
  let latched = false;
  function clear() {
    latched = false;
    sources.clear();
    change(false);
  }
  function press(id) {
    if (sources.has(id) || !allowsInput()) return;
    sources.add(id);
    if (toggle()) latched = !latched;
    change(toggle() ? latched : true);
  }
  function release(id) {
    if (!sources.delete(id)) return;
    if (!toggle()) change(sources.size > 0);
  }
  for (const el of [lid, screen]) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || mode() !== 'playing' || !allowsInput()) return;
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* window-level fallback below */
      }
      press(e.pointerId);
    });
    el.addEventListener('lostpointercapture', (e) => release(e.pointerId));
    el.addEventListener('contextmenu', (e) => {
      if (mode() === 'playing') e.preventDefault();
    });
  }
  for (const k of ['pointerup', 'pointercancel'])
    window.addEventListener(k, (e) => release(e.pointerId));
  lid.addEventListener('click', (e) => {
    // Assistive activation has no pointer events. Keep a second-activation release.
    if (e.detail !== 0 || !allowsInput()) return;
    if (toggle()) {
      press('assist');
      release('assist');
    } else if (sources.has('assist')) release('assist');
    else press('assist');
  });
  window.addEventListener('keydown', (e) => {
    if (modal() || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))
      return;
    const now = mode();
    if (
      (e.code === 'KeyP' && ['paused', 'playing'].includes(now)) ||
      (e.code === 'Escape' && now === 'playing')
    ) {
      e.preventDefault();
      if (!e.repeat) pausedByUser();
      return;
    }
    if (now !== 'playing') return;
    if (e.code === 'Space' || e.code === 'KeyZ' || (e.code === 'Enter' && e.target === lid)) {
      e.preventDefault();
      if (!e.repeat) press(e.code);
    }
  });
  window.addEventListener('keyup', (e) => release(e.code));
  function away() {
    interrupt();
    clear();
  }
  window.addEventListener('blur', away);
  window.addEventListener('pagehide', away);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) away();
  });
  return clear;
}
