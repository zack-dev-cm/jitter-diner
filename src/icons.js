const lines = {
  sound: 'M4 9h4l5-4v14l-5-4H4z M16 9q3 3 0 6 M19 6q6 6 0 12',
  silent: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m-5 0 5-5',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9c0-4 7-4 6 0-.5 2-3 2-3 5m0 3v.2',
  book: 'M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h5',
  lid: 'M2 17h20m-19-3a9 8 0 0 1 18 0H3z M10 6V4h4v2 M5 20h14',
  check: 'M4 12l5 5L20 6',
  close: 'M5 5l14 14M19 5 5 19',
  play: 'M6 4v16l13-8Z',
  pause: 'M8 5v14m8-14v14',
  repeat: 'M4 11a8 8 0 1 1 2 7M4 4v7h7',
  receipt: 'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 7h6m-6 4h6m-6 4h4',
  share:
    'M6 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M22 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M22 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M6 11l11-5m0 12L6 13',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2M12 20v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  star: 'M12 2l3 7 7 .3-5.3 5 1.9 7-6.6-3.8-6.6 3.8 1.9-7-5.3-5L9 9Z',
  meter: 'M2 17A10 10 0 0 1 22 17 M5 19h14M12 16l5-7M6 13l-1-1m4-3L8 7',
};
export const icon = (id) =>
  '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="' +
  (id === 'play' || id === 'star' ? 'currentColor' : 'none') +
  '" aria-hidden="true"><path d="' +
  lines[id] +
  '"/></svg>';
