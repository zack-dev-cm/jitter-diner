// All scenery, characters and effects are drawn from paths at display resolution.
import {
  clamp,
  mix,
  noise as rnd,
  FLOOR as base,
  PITCH as step,
  EDGE as start,
  TRAVEL as travel,
  DRIVE,
  HZ,
} from './track.js';

const { sin, cos, min, max } = Math,
  tau = Math.PI * 2;
const skies = [
  ['#172745', '#47658b', '#ea8b76'],
  ['#3a2750', '#a95870', '#eeb183'],
  ['#222f47', '#53637c', '#b9c8db'],
  ['#281c40', '#594d91', '#fc9195'],
  ['#664d7d', '#dd7978', '#ffe39e'],
];
const broth = ['#ff9b38', '#ec5547', '#85ba59', '#ffc445', '#f57e4e'];
const guests = [
  ['#87acbb', '#527089'],
  ['#ffcc9d', '#e97f59'],
  ['#fff1d6', '#a89078'],
  ['#99a4cc', '#4e5484'],
  ['#ffd27b', '#f08a47'],
];
export function customerLine(soup, won) {
  return won
    ? soup === 100
      ? 'Every last drop!'
      : 'Worth the wait!'
    : soup >= 68
      ? 'Still downloading?'
      : soup >= 36
        ? 'A soup sample?'
        : 'I’ll have the spoon.';
}

export function createArtist(art) {
  let g = art.getContext('2d', { alpha: false }),
    skyLayer,
    oldTheme,
    W,
    H = 504,
    track,
    route,
    body,
    still,
    theme,
    shot,
    game,
    clock,
    arrived,
    won,
    perfect;
  const shapes = new Map();
  let scaleX = 1;
  const road = (x) => track.road(body.x + (x - body.x) / scaleX);
  const ink = '#192337',
    night = '#17223b',
    blue = '#214660',
    sea = '#2c8c8b',
    mint = '#69dfc3',
    paper = '#ffefd5',
    gold = '#ffc65c',
    red = '#ed5040',
    tomato = '#f36142',
    orange = '#ff9b38';
  function rect(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  function box(x, y, w, h, r, c, edge = null, lw = 2) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    fill(c, edge, lw);
  }
  function oval(x, y, rx, ry, c, edge = null, lw = 2) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, tau);
    fill(c, edge, lw);
  }
  function fill(c, b = null, lw = 2) {
    if (c) {
      g.fillStyle = c;
      g.fill();
    }
    if (b) {
      g.strokeStyle = b;
      g.lineWidth = lw;
      g.stroke();
    }
  }
  function line(x, y, X, Y, c, lw = 2) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    fill(null, c, lw);
  }
  function path(d, c = null, s = null, w = 2) {
    let p = shapes.get(d);
    if (!p) {
      p = new Path2D(d);
      // Dynamic arm coordinates should not grow the static silhouette cache.
      if (!d.includes('.') && shapes.size < 100) shapes.set(d, p);
    }
    if (c) {
      g.fillStyle = c;
      g.fill(p);
    }
    if (s) {
      g.strokeStyle = s;
      g.lineWidth = w;
      g.stroke(p);
    }
  }
  function text(t, x, y, size, color, font = 'Lilita', a = 'left') {
    g.font = size + 'px ' + font + ',sans-serif';
    g.fillStyle = color;
    g.textAlign = a;
    g.fillText(t, x, y);
  }
  function gradient(y, y2, ...cs) {
    let a = g.createLinearGradient(0, y, 0, y2);
    cs.forEach((c, i) => a.addColorStop(i / (cs.length - 1), c));
    return a;
  }
  function local(x, y, rot, fn, scale = 1) {
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(rot);
    if (scale !== 1) g.scale(scale, scale);
    fn();
    g.restore();
  }
  function star(x, y, r, col) {
    local(x, y, 0, () => path('M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10', col), r / 10);
  }
  function lamps(x, h) {
    line(x, 0, x, h, ink, 4);
    box(x - 9, h - 12, 18, 26, 4, '#a8624a', ink, 3);
    oval(x, h + 29, 27, 14, '#fff6b5', ink, 2);
    local(x, h, 0, () => {
      path('M-59 31 Q-43 -3 0 -3 Q43 -3 59 31Z', red, ink, 3);
      path('M-42 24 Q-29 6 -15 5', null, '#ff9075', 4);
    });
    line(x - 57, h + 32, x + 57, h + 32, gold, 5);
    let light = gradient(h + 33, h + 188, '#ffc05845', '#ffd58100');
    g.beginPath();
    g.moveTo(x - 51, h + 33);
    g.lineTo(x + 51, h + 33);
    g.lineTo(x + 99, h + 188);
    g.lineTo(x - 99, h + 188);
    fill(light);
  }
  function bottle(x, y, col) {
    local(x, y, 0, () => {
      path('M-3 -23L-2 -35L2 -35L3 -23Q8 -22 8 -18L8 0L-8 0L-8 -18Q-8 -22 -3 -23', col, ink, 1.7);
      box(-6, -15, 12, 8, 1, '#fbe8c2');
    });
  }
  function booth(x) {
    local(x, 243, 0, () => {
      box(0, -6, 231, 120, 25, '#984350', ink, 3);
      box(6, 0, 219, 82, 20, '#ce584f', ink, 2);
      for (let i = 0; i < 7; i++) {
        box(13 + i * 29, 2, 26, 77, 11, '#d85c51', '#b44d48', 1.5);
        line(20 + i * 29, 11, 20 + i * 29, 28, '#f98966', 2);
      }
      box(2, 73, 227, 28, 13, '#f7795f', ink, 3);
      rect(14, 103, 203, 28, ink);
      oval(112, 129, 52, 7, ink);
      box(103, 61, 18, 66, 4, '#539797', ink, 4);
      rect(109, 77, 5, 46, '#9ad8bb');
      bottle(118, 47, '#f8b956');
      bottle(99, 47, red);
      box(28, 45, 169, 15, 8, paper, ink, 3);
      box(31, 55, 162, 8, 4, '#43898f', ink, 2);
    });
  }
  function sky(cam) {
    const pal = skies[theme];
    rect(0, 0, W, H, gradient(0, 304, ...pal));
    if (theme === 4 || theme === 1) {
      oval(W * 0.7, 148, 57, 57, theme === 4 ? '#ffe580' : '#fccb84');
      for (let k = 0; k < 5; k++)
        line(W * 0.7 - 63, 148 + k * 10, W * 0.7 + 63, 148 + k * 10, pal[1], 2 + k * 0.8);
    }

    for (let i = 0; i < 60; i++) {
      const x = (((rnd(i + 30) * 1500 - cam * 0.055) % 1500) + 1500) % 1500;
      const y = 18 + rnd(i + 4) * 125;
      oval(x, y, rnd(i) * 1.5 + 0.3, rnd(i) * 1.5 + 0.3, '#ffe6be96');
    }
    if (theme !== 1 && theme !== 4) {
      const m = W * 0.67;
      oval(m, 102, 32, 32, '#ffe2a2');
      oval(m - 12, 93, 30, 30, theme === 2 ? '#45546b' : theme === 3 ? '#463869' : '#324b71');
    }
    for (let j = 0; j < 2; j++) {
      const off = cam * (0.1 + j * 0.08),
        w = j ? 50 : 32;
      for (let i = Math.floor(off / w) - 1; i < (W + off) / w + 1; i++) {
        let x = i * w - off,
          y = (j ? 162 : 102) + rnd(i + 31 * j) * 84;
        rect(x, y, w - 1, 307 - y, j ? '#192f4a' : '#315070');
        if (i % 3 === 0) line(x + w * 0.6, y, x + w * 0.6, y - 21, '#192f4a', 2);
        for (let p = 0; p < 4; p++)
          for (let k = 0; k < 7; k++)
            if (rnd(p + 19 * k + i * 31) > 0.62)
              rect(
                x + 5 + p * w * 0.22,
                y + 7 + k * 13,
                w * 0.105,
                6,
                k % 2 ? '#ffd98eaa' : '#9bcfbb88',
              );
      }
    }
  }
  function scenery(cam, t) {
    const bgCam = still ? 0 : cam;
    if (
      !skyLayer ||
      skyLayer.width !== art.width ||
      skyLayer.height !== art.height ||
      oldTheme !== theme
    ) {
      skyLayer = document.createElement('canvas');
      skyLayer.width = art.width;
      skyLayer.height = art.height;
      oldTheme = theme;
      const real = g;
      g = skyLayer.getContext('2d');
      g.scale(art.width / W, art.height / H);
      sky(0);
      g = real;
    }
    g.drawImage(skyLayer, 0, 0, W, H);
    cam = bgCam;
    if (theme === 2) {
      for (let i = 0; i < 95; i++) {
        const x = rnd(i + 400) * (W + 55);
        const y = (rnd(i + 800) * 275 + (still ? 0 : t * 400)) % 275;
        line(x, y, x - 4, y + 15, '#b1dcff70', 1.7);
      }
    }
    if (theme === 3) {
      const x = still ? 190 : W + 160 - ((t * 178 + 260) % (W + 740));
      line(0, 203, W, 203, '#1a2335', 6);
      for (let k = 0; k < 4; k++) {
        box(x + k * 158, 161, 156, 39, 8, '#db6a53', ink, 2.6);
        for (let j = 0; j < 6; j++) box(x + k * 158 + 9 + j * 24, 168, 19, 18, 4, '#ffe086', ink, 2);
      }
    }
    for (let i = -1; i < 6; i++) {
      const x = i * 306 - ((cam * 0.45) % 306);
      rect(x, 0, 15, 265, '#112d40');
      rect(x + 3, 0, 3, 265, '#4c9799');
      local(x + 155, 80, 0.45, () => {
        rect(-25, -100, 25, 259, '#c7f0ff0c');
        rect(16, -100, 5, 259, '#c7f0ff10');
      });
    }
    rect(0, 0, W, 20, '#153346');
    rect(0, 20, W, 4, '#61b5b1');
    rect(0, 25, W, 8, ink);
    rect(0, 232, W, 162, '#275965');
    rect(0, 232, W, 8, mint);
    rect(0, 241, W, 5, ink);
    rect(0, 358, W, 200, '#2c6870');
    for (let i = 0; i < 4; i++) rect(0, 252 + i * 24, W, 2, '#3d7c7c');
    // A row of diner booths, one scrolling layer closer than the skyline.
    for (let i = -1; i < 6; i++) {
      let x = i * 328 - ((cam * 0.64) % 328);
      if (x + 250 < 0 || x > W) continue;
      booth(x);
      lamps(x + 115, 40);
    }
    for (let i = -1; i < 15; i++) {
      const x = i * 96 - ((cam * 0.83) % 96);
      rect(x, 372, 45, 42, '#28515c');
      rect(x + 42, 355, 48, 18, '#28515c');
    }
    rect(0, 0, W, 394, gradient(0, 394, '#0e182c25', '#0e182c0d', '#0e182c40'));
  }
  function terrain(cam, zones, compact) {
    g.beginPath();
    g.moveTo(-4, H);
    for (let i = -4; i < W + 6; i += 3) g.lineTo(i, road(i + cam));
    g.lineTo(W + 8, H);
    g.closePath();
    fill('#143843');
    g.save();
    g.clip();
    for (let i = Math.floor(cam / 42) - 2; i < (cam + W) / 42 + 2; i++) {
      const X = i * 42 - cam;
      for (let j = 0; j < 6; j++) {
        let depth = 17 + j * 23;
        let a = road(i * 42),
          b = road(i * 42 + 42);
        g.beginPath();
        g.moveTo(X, a + depth);
        g.lineTo(X + 42, b + depth);
        g.lineTo(X + 42, b + depth + 23);
        g.lineTo(X, a + depth + 23);
        g.closePath();
        fill((i + j) % 2 === 0 ? '#296365' : '#26595d');
      }
    }
    g.restore();
    for (const [d, c, lw] of [
      [8, ink, 24],
      [8, mint, 10],
      [2, paper, 5],
    ]) {
      g.beginPath();
      for (let i = -6; i < W + 9; i += 3) g.lineTo(i, road(i + cam) + d);
      fill(null, c, lw);
    }
    // The same cover intervals appear under the skates and on the time bar.
    // Both endpoints use the perspective of the floor under the current camera.
    const position = (tick) => body.x - cam + ((track.total * tick) / DRIVE - body.x) * scaleX;
    for (const { from, to } of zones) {
      const a = position(from),
        b = position(to);
      if (b < 0 || a > W) continue;
      g.save();
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(a, road(a + cam) + 7);
      for (let x = a + 2; x < b; x += 2) g.lineTo(x, road(x + cam) + 7);
      g.lineTo(b, road(b + cam) + 7);
      fill(null, gold, 14);
      g.setLineDash([8, 9]);
      fill(null, '#fff0b9', 12);
      g.restore();
    }
    for (let i = 0; i < route.length; i++) {
      const point = body.x + (start + i * step - body.x) * scaleX;
      const x = point - cam,
        y = road(point);
      if (x < -50 || x > W + 50) continue;
      const active = Math.abs(start + i * step - body.x) < step / 2;
      const col = track.heights[i] > 43 ? gold : mint;
      oval(x, y + 7, 6, 6, col, ink, 2);
      if (shot) continue;
      const major = col === gold;
      if (!major && (compact || scaleX < 0.86)) continue;
      const fs = compact || W < 735 ? 26 : 18;
      const small = route[i] > 9999 ? fs - 5 : route[i] >= 1000 ? fs - 2 : fs;
      const r = major ? (scaleX < 0.82 ? 50 : 55) : 49;
      // Both the gauge and the incoming crest already identify the active peak.
      if (x - r < 2 || x + r > W - 2 || (major && active && game === 'playing' && W >= 735)) continue;
      box(x - r, y + 24, r * 2, fs + 13, 13, active ? paper : night, major ? gold : null, 2);
      text(
        route[i] + (route[i] >= 1000 ? 'ms' : ' ms'),
        x,
        y + fs + 29,
        small,
        active ? ink : col,
        'Mono',
        'center',
      );
      if (major && x > W * 0.28 + 100 && x < W - 20 && game === 'ready') {
        local(x, y - 33 + (still ? 0 : 4 * sin(clock * 3)), 0, () => {
          path('M-17 -14 L0 3 L17 -14', null, ink, 12);
          path('M-17 -14 L0 3 L17 -14', null, gold, 7);
        });
      }
    }
  }
  function skate(x, y, a, phase) {
    local(x, y, a, () => {
      box(-18, -14, 42, 9, 4, '#5ab4af', ink, 3);
      path('M-17 -16 L-16 -30 L5 -30 L8 -25 Q25 -25 25 -15 Z', red, ink, 3.5);
      line(-10, -23, -5, -23, paper, 2.8);
      line(2, -23, 6, -23, paper, 2.8);
      for (let k of [-10, 16])
        local(k, -6, phase, () => {
          oval(0, 0, 7, 7, gold, ink, 3);
          oval(0, -1, 2.5, 2.5, ink);
        });
    });
  }
  function catFace(col, patch, pupil, surprise, glance, hat) {
    path(
      'M-46 -13 L-45 -51 Q-44 -56 -39 -54 L-14 -36 Q1 -39 17 -35 L39 -53 Q45 -56 45 -49 L46 -14 C65 23 39 40 4 39 C-42 41 -63 18 -46 -13Z',
      col,
      ink,
      4,
    );
    path('M-39 -31 L-39 -44 L-25 -33Z M30 -32 L39 -43 L39 -27Z', '#f49a84');
    path('M-48 -5 Q-32 -10 -24 -32 Q-15 -34 -11 -31 Q-13 -1 -49 9Z', patch);
    for (const x of [-15, 23]) {
      if (
        !surprise &&
        ((hat && !still && clock % 3.6 > 3.46) || (arrived && won && (hat ? !perfect : perfect)))
      ) {
        path('M' + (x - 9) + ' 1 q9 -13 18 0', null, pupil, 4);
      } else if (surprise) {
        oval(x, -1, 12, 15, '#fff9e9', ink, 2.8);
        oval(x + glance, -1, 4.5, 7, ink);
        oval(x + glance + 1, -3, 1.5, 2, paper);
      } else {
        oval(x + glance, -1, 5.8, 9, pupil);
        oval(x + glance + 1, -4, 1.7, 2.1, col);
      }
      oval(x - 1, 13, 7, 3.4, '#ef7663');
    }
    path('M1 6 Q5 3 11 6 L6 11Z', pupil, pupil, 1);
    if (!hat && arrived && !won) path('M-4 21 Q6 11 16 21', null, pupil, 3);
    else if (arrived && won && (hat ? !perfect : perfect)) {
      path('M-7 13 Q5 16 19 13 Q7 37 -7 13Z', ink, ink, 2);
      path('M-1 20 Q6 15 13 20 Q6 27 -1 20Z', '#fe8575');
    } else if (surprise) oval(6, 18, 5, 6.5, ink);
    else path('M-4 13 Q1 18 6 12 Q10 18 16 13', null, pupil, 2.7);
    for (let side of [-1, 1]) {
      line(34 * side, 9, side * 59, 6, ink, 2.3);
      line(35 * side, 15, side * 57, 20, ink, 2.3);
    }
    if (hat)
      local(-9, -40, -0.14, () => {
        path('M-26 -8 L-34 -24 Q-3 -34 31 -23 L26 -2 L-26 2Z', paper, ink, 3.7);
        path('M-27 -8 Q0 -14 26 -11 L26 -4 Q0 -8 -26 -2Z', tomato);
        path('M-27 -8Q-21 -17 -31 -23', null, ink, 2);
        star(0, -19, 5, red);
      });
  }
  function bowl(x, y, b, t) {
    const erupt = clamp(b.spill * 1.15, 0, 1) * (b.steady ? 0 : 1);
    const angle =
      clamp(0.1 * b.grade + 0.29 * b.tilt - 0.022 * b.w, -0.37, 0.37) * (1 - 0.95 * b.shield);
    local(x, y, angle, () => {
      oval(0, 39, 69, 6, '#d8f8de', ink, 3);
      line(-54, 40, 54, 40, sea, 3);
      path('M-51 -1 Q-42 39 -4 37 Q41 38 52 -1Z', tomato, ink, 4);
      box(-24, 32, 48, 6, 3, paper, ink, 2.8);
      path('M-45 9 Q0 21 46 9', null, paper, 5);
      oval(0, 0, 52, 9, paper, ink, 3.8);
      const liquid = clamp(b.soup / 100, 0, 1);
      oval(0, 0, 46, 6, '#b48571');
      if (liquid > 0.005) {
        local(0, (1 - liquid) * 4 - 2, clamp(b.tilt * 0.105, -0.22, 0.22), () => {
          g.scale(0.22 + 0.78 * Math.sqrt(liquid), 0.35 + 0.65 * liquid);
          oval(0, 0, 46, 6, broth[theme]);
          path('M-23 -1 Q-10 -8 0 -1 T28 -1', null, '#ffdf71', 3);
          oval(15 + 13 * sin(2 * t + b.tilt), 0, 7, 3, '#ffde8e');
          for (let k = -1; k <= 1; k++)
            rect(k * 18 + 4 * cos(3 * t), -2 + sin(k * 11 + t), 5, 3, '#368348');
        });
      }
      if (liquid > 0.04 && b.shield < 0.2 && erupt < 0.12)
        for (let k of [-1, 0, 1]) {
          local(
            k * 23 + 3 * sin(3 * t),
            -17 - 3 * sin(k + 4 * t),
            0,
            () => {
              path('M0 0 C18 -13 -14 -20 2 -35', null, '#fff4ddbd', 3.7);
            },
            k === 0 ? 1 : 0.75,
          );
        }
      if (erupt > 0.08 && liquid > 0.005) {
        // A broad sheet follows the rim and breaks into ballistic droplets.
        const burst = still ? 0.61 : erupt * (0.84 + 0.14 * sin(14 * t));
        g.save();
        g.translate(32, -3);
        g.rotate(-angle * 0.65);
        g.scale(burst, burst);
        path(
          'M-38 1 C-7 -10 -23 -58 16 -69 Q30 -71 23 -55 Q13 -42 18 -30 C23 -50 54 -66 91 -48 Q107 -37 98 -28 Q92 -22 79 -30 C49 -42 43 -13 19 0Z',
          broth[theme],
          ink,
          4,
        );
        path('M-15 -21 Q-10 -52 7 -56 M35 -26 Q58 -53 82 -41', null, '#ffe492', 6);
        oval(65, -74, 8, 12, broth[theme], ink, 3);
        oval(43, -92, 5, 6, gold, ink, 2.5);
        g.restore();
      }
      if (b.shield > 0.01) {
        g.save();
        g.globalAlpha = b.shield;
        box(-57, -12, 114, 11, 5, mint, ink, 3);
        path('M-48 -13 Q-32 -47 0 -44 Q35 -46 48 -13Z', '#c3f5dc', ink, 3);
        box(-9, -51, 18, 7, 3, gold, ink, 3);
        g.restore();
      }
      star(0, 23, 8, paper);
      if (b.shield > 0.7) path('M-12 -25 L-4 -19 L10 -32', null, '#106459', 5);
      if (b.soup < 95 && b.shield < 0.5) {
        box(-25, 14, 50, 12, 5, ink);
        if (b.soup > 0) box(-22, 17, 44 * liquid, 6, 3, gold);
      }
    });
  }
  function waiter(X, ground, t, b, brace, scale = 1) {
    const rolling = b.t < 10 && b.t > 0,
      alarm = b.spill > 0.08 && b.t < 10.55;
    const relieved = won && !perfect && arrived ? (still ? 1 : clamp((b.t - 10.66) * 3, 0, 1)) : 0;
    const cycle = rolling ? sin(t * 9) : sin(t * 4) * 0.36;
    const sway = clamp(0.14 * b.grade + 0.12 * b.tilt - 0.21 * b.spill + 0.12 * brace, -0.39, 0.3);
    const lift = cycle * 2.8 + brace * 12;
    local(
      X,
      ground,
      0,
      () => {
        oval(1, 0, 44, 5, '#14223877');
        local(0, -43 + brace * 11, sway, () => {
          local(-38, -23, 0.14 * cycle + 0.54 * b.spill, () => {
            const tail = 'M21 -2 Q-46 13 -46 -23 Q-46 -54 -67 -44';
            path(tail, null, ink, 23);
            path(tail, null, orange, 15);
            path('M-48 -33 Q-52 -51 -67 -44', null, paper, 15);
          });
        });
        for (let d of [-1, 1]) {
          let sx = d * (23 - 5 * cycle + 9 * brace),
            sy = clamp(road(b.x + sx) - ground, -27, 27);
          if (b.t === 0) sy = 0;
          // Shift the knees forward while both skates stay on the slope.
          g.beginPath();
          g.moveTo(d * 13, -58 + brace * 11);
          g.quadraticCurveTo((sx + d * 13) / 2 + 13 * brace, (sy - 79) / 2 + brace * 4, sx, sy - 21);
          fill(null, ink, 23);
          fill(null, paper, 16);
          skate(sx, sy, Math.atan((road(b.x + sx + 14) - road(b.x + sx - 14)) / 28), b.x / 7);
        }
        local(0, -54 + lift + 9 * relieved, sway + 0.16 * relieved, () => {
          path('M-23 -57 Q-36 -41 -41 -7 Q-40 8 -1 7 Q32 8 34 0 Q33 -36 22 -58Z', mint, ink, 4);
          path('M-12 -36 L-14 3 Q18 9 34 -1 L30 -31 Z', paper, ink, 3);
          line(-32, -25, 29, -22, red, 5);
          if (alarm) {
            const dx = -43 - 41 * b.spill,
              dy = -15 - 49 * b.spill;
            line(-28, -42, dx, dy, ink, 22);
            line(-28, -42, dx, dy, mint, 15);
            oval(dx, dy, 12, 11, paper, ink, 3);
          } else {
            path('M-29 -45 Q-53 -38 -51 -18 Q-45 -4 -33 -13 L-20 -29', mint, ink, 4);
            oval(-43, -15, 12, 11, paper, ink, 3);
          }
          oval(7, -34, 2.5, 2.5, ink);
          path('M-14 -62 L4 -52 L22 -61 L22 -42 L4 -50 L-14 -42Z', red, ink, 3);
          oval(4, -51, 5, 5, tomato, ink, 2);
          local(-4, -95 + 0.4 * lift + 5 * relieved, -sway * 0.44 + 0.1 * relieved, () =>
            catFace(paper, orange, ink, alarm, 3, true),
          );
        });
        const ay = -85 + lift + clamp(b.tilt * 12, -12, 12) - b.spill * 6;
        const arm = 'M26 ' + (-91 + brace * 12) + ' Q44 ' + (-58 + brace * 8) + ' 80 ' + (ay + 7);
        path(arm, null, ink, 24);
        path(arm, null, mint, 17);
        oval(85, ay + 6, 16, 9, paper, ink, 3.2);
        const reach = clamp((b.t - 10) / 0.64, 0, 1);
        const ease = reach * reach * (3 - 2 * reach);
        bowl(105 + 53 * ease, ay - 40 - 18 * sin(Math.PI * ease), b, t);
        if (alarm) {
          path('M-68 -161Q-80 -180 -69 -185Q-55 -190 -68 -161', '#9be5ee', ink, 2.7);
          star(-90, -171, 10, gold);
          star(-82, -139, 5, paper);
        }
        if (relieved) {
          path('M-52 -134Q-64 -146 -54 -156Q-42 -144 -52 -134Z', '#9be5ee', ink, 2.7);
        }
        if (rolling && !still) {
          for (let k = 0; k < 3; k++)
            line(
              -131 + k * 12 + cycle * 4,
              -32 - k * 6,
              -81 + k * 5,
              -32 - k * 6,
              k === 1 ? gold : paper,
              2.8,
            );
        }
      },
      scale,
    );
  }
  function customer(x, t, b) {
    local(x, base - 11, 0, () => {
      box(-1, -95, 88, 99, 20, '#cc534b', ink, 4);
      box(57, -120, 37, 124, 14, tomato, ink, 4);
      // Miso glides up to the booth. Let the customer read the bowl before
      // springing up with the spoon or folding down to inspect the remains.
      const u = still ? (arrived ? 1 : 0) : clamp((b.t - 10.46) / 0.48, 0, 1);
      const look = u * u * (3 - 2 * u);
      const cheer = won && perfect ? look : 0,
        pleased = won && !perfect ? look : 0,
        slump = won ? 0 : look;
      const hop = still ? 0 : 13 * cheer * sin(Math.PI * u);
      const coatX = 12 - 13 * slump - 6 * pleased;
      oval(
        coatX,
        -64 - 22 * cheer + 8 * slump - hop,
        40 + 6 * slump,
        49 + 20 * cheer - 6 * slump,
        gold,
        ink,
        4,
      );
      const fur = guests[theme][0];
      function arm(x1, y1, x2, y2) {
        line(x1, y1, x2, y2, ink, 23);
        line(x1, y1, x2, y2, fur, 16);
        oval(x2, y2, 12, 12, fur, ink, 3);
      }
      arm(
        31 - 13 * slump,
        -74 - 26 * cheer,
        49 + 29 * cheer - 20 * slump + 10 * pleased,
        -64 - 94 * cheer - hop - 40 * pleased,
      );
      local(
        8 * cheer - 20 * slump - 12 * pleased,
        -143 + sin(t * 3) * 2 - 29 * cheer + 15 * slump - hop,
        0.03 * sin(3 * t) + 0.13 * cheer - 0.29 * slump - 0.12 * pleased,
        () => {
          catFace(guests[theme][0], guests[theme][1], ink, arrived && !won, -3, false);
          if (arrived && !won) {
            line(-22, -13, -12, -18, ink, 3.4);
            line(12, -14, 24, -10, ink, 3.2);
            path('M31 -28Q15 -8 30 -7Q44 -9 31 -28', '#9be5ee', ink, 2);
          }
          if (theme === 1) path('M-12 -32L-31 -57 L-36 -35 L-14 -32 L5 -55 L10 -33Z', '#f8adcf', ink, 3);
          if (theme === 2) box(-28, -60, 54, 19, 8, red, ink, 3);
          if (theme === 3) {
            box(-53, -51, 90, 20, 12, sea, ink, 3);
            box(-63, -36, 81, 8, 4, mint, ink, 3);
          }
          if (theme === 4) star(28, -32, 17, gold);
        },
        0.89,
      );
      const px = -24 - 39 * cheer + 14 * slump - 9 * pleased;
      const py = -65 - 86 * cheer - hop - 18 * pleased - (still ? 0 : (1 - look) * (4 + 8 * sin(t * 5)));
      arm(-8 - 7 * slump, -75 - 24 * cheer, px, py);
      local(
        px,
        py,
        0.17 - 0.76 * cheer + 1.16 * slump + 0.36 * pleased + (still ? 0 : 0.11 * cos(4 * t)),
        () => {
          line(0, 0, 2, -36, ink, 8);
          line(0, 0, 2, -36, paper, 4);
          oval(2, -43, 8, 12, paper, ink, 2.3);
          oval(2, -43, 4, 7, '#88beb8');
          oval(0, -5, 9, 10, fur, ink, 2.3);
        },
      );
      if (arrived && pleased) {
        local(54, -165 + (still ? 0 : 4 * sin(t * 5)), 0, () => {
          path('M0 16 C-41 -9 -9 -26 0 -11 C11 -27 39 -9 0 16Z', '#ff7970', ink, 3);
          oval(-9, -8, 3, 2, paper);
        });
      } else if (arrived && won) {
        for (const side of [-1, 1]) {
          const x = side < 0 ? -92 : 90;
          star(x, -201 - hop, 11, gold);
          line(x + side * 5, -173 - hop, x + side * 19, -181 - hop, paper, 4.5);
        }
      } else if (arrived) {
        for (const [x, y] of [
          [34, -167],
          [54, -145],
        ])
          local(x, y, 0.8, () => {
            path('M0 -12Q-15 9 0 10 Q15 9 0 -12Z', '#9be5ee', ink, 2);
          });
      }
      box(-97, -13, 94, 13, 6, ink);
      rect(-61, -66, 17, 58, sea);
      box(-127, -74, 147, 12, 6, paper, ink, 3);
      box(-122, -67, 140, 8, 3, sea, ink, 2);
      if (arrived) {
        local(-47, won && perfect ? -267 : -238, 0, () => {
          const phrase = customerLine(b.soup, won);
          const size = W < 735 ? 29 : 25;
          g.font = size + 'px Lilita,sans-serif';
          const half = Math.ceil(g.measureText(phrase).width / 2 + 23);
          box(-half, -42, half * 2, 61, 16, paper, ink, 3);
          path('M12 15L30 31L31 15', paper);
          path('M12 19L30 31L31 19', null, ink, 3);
          text(phrase, 0, -2, size, ink, 'Lilita', 'center');
        });
      }
    });
  }

  return function paint(state, options = {}) {
    body = state;
    track = body.track;
    route = track.route;
    still = !!options.still;
    shot = !!options.receipt;
    game = options.mode || 'ready';
    theme = track.theme || 0;
    clock = still ? 0 : (options.clock ?? body.t);
    W = clamp((H * art.width) / art.height, 600, 1150);
    arrived = body.t >= travel + 0.66;
    won = Math.round(body.soup) >= (options.goal ?? 90);
    perfect = body.soup === 100;
    const X = W * (W > 740 ? 0.29 : 0.26);
    scaleX = clamp((W - X - 66) / 555, 0.69, 1);
    const cam = body.x - X;
    g.save();
    g.setTransform(art.width / W, 0, 0, art.height / H, 0, 0);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    scenery(cam, clock);
    const zones = options.zones ?? [];
    terrain(cam, zones, options.compact);
    if (track.total - cam < W + 12) customer(track.total - cam + 235, clock, body);
    // Brace for the next crest, then extend the knees on the descent.
    // The pose follows the simulation clock, including slow speed and pause.
    let brace = 0;
    if (!still && !shot && body.tick > 0 && body.tick < DRIVE) {
      for (const z of zones) {
        const offset = (body.tick - z.at) / HZ;
        const phase = 1 - Math.abs(offset) / (offset < 0 ? 0.48 : 0.34);
        if (phase > 0) brace = max(brace, phase * phase * (3 - 2 * phase));
      }
      brace *= 0.72 + 0.28 * body.shield;
    }
    waiter(X, road(body.x), clock, body, brace);
    if (!still)
      for (const a of body.trail) {
        const z = a.r * max(0.25, a.life);
        if (a.x - cam < X + 59 && Math.abs(a.y - (road(body.x) - 145)) < 61) continue;
        local(a.x - cam, a.y, Math.atan2(a.dy, a.dx), () => {
          oval(0, 0, z * 1.4, z, a.bean ? '#95e2a1' : broth[theme], ink, 1.5);
          oval(-0.3 * z, -0.3 * z, 0.6 * z, 0.22 * z, paper);
        });
      }
    if (arrived && won && perfect && !still) {
      const u = clamp((body.t - 10.66) / 1.2, 0, 1);
      for (let i = 0; i < 20; i++) {
        const a = i * 2.39,
          dist = (88 + rnd(i) * 94) * Math.sqrt(u);
        const dx = cos(a) * dist,
          dy = sin(a) * dist;
        if (Math.abs(dx) > 62 || Math.abs(dy) > 60)
          star(
            X + 228 + dx,
            255 + dy + u * u * 28,
            (1 - u * 0.45) * (6 + 5 * rnd(i + 111)),
            i % 2 ? gold : mint,
          );
      }
    }
    if (body.steady && !shot) {
      const x = X + 108,
        y = road(body.x) - 201;
      box(x - 43, y - 9, 86, 18, 8, night, ink, 2);
      const len = max(0, 78 * (options.fraction ?? 0));
      if (len > 0.2) box(x - 39, y - 5, len, 10, 5, len < 14 ? gold : mint);
    }
    g.restore();
  };
}
