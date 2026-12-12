import { createArtist } from './art.js';
import { HZ, traceSource } from './track.js';

export function renderReceipt(b, plan, meta) {
  const t = b.track;
  const paper = document.createElement('canvas');
  paper.width = 1080;
  paper.height = 1350;
  const scene = document.createElement('canvas');
  scene.width = 960;
  scene.height = 535;
  createArtist(scene)(b, { receipt: true, goal: plan.goal, clock: b.t });
  const c = paper.getContext('2d'),
    ink = '#172338',
    cream = '#fff6df',
    teal = '#08665c',
    red = '#bd3226',
    gold = '#ffcc5b';
  function print(text, x, y, size, face = 'Lilita', col = ink, align = 'center') {
    c.font = size + 'px ' + face + ', sans-serif';
    c.fillStyle = col;
    c.textAlign = align;
    c.fillText(text, x, y);
  }
  c.fillStyle = teal;
  c.fillRect(0, 0, 1080, 1350);
  c.fillStyle = cream;
  c.beginPath();
  c.roundRect(33, 34, 1014, 1282, 23);
  c.fill();
  for (let x = 66; x < 1044; x += 43) {
    c.fillStyle = teal;
    for (const y of [34, 1316]) {
      c.beginPath();
      c.arc(x, y, 10, 0, 2 * Math.PI);
      c.fill();
    }
  }
  print('Jitter Diner', 540, 155, 107, 'Lilita', red);
  const label = t.day ? t.name + ' / ' + t.day : t.name;
  print(
    label.toUpperCase() + '   ·   ' + (meta.practice ? 'PRACTICE' : t.guest.toUpperCase() + '’S TABLE'),
    540,
    207,
    28,
    'Mono',
    teal,
  );
  c.save();
  c.beginPath();
  c.roundRect(80, 245, 920, 513, 26);
  c.clip();
  c.drawImage(scene, 80, 245, 920, 513);
  c.restore();
  c.lineWidth = 5;
  c.strokeStyle = ink;
  c.stroke();
  c.fillStyle = gold;
  c.beginPath();
  c.roundRect(234, 725, 612, 63, 32);
  c.fill();
  c.stroke();
  print(
    meta.practice
      ? 'PRACTICE RUN'
      : meta.duel != null
        ? meta.duel > 0
          ? 'DUEL WON'
          : meta.duel === 0
            ? 'DUEL TIED'
            : 'FRIEND WINS'
        : meta.success
          ? 'ORDER SERVED'
          : 'SOUP ON THE LOOSE',
    540,
    768,
    31,
    'Mono',
  );
  print(meta.score + '% delivered', 540, 912, 111);
  const diff = meta.score - plan.bare;
  const label2 =
    diff > 0
      ? '+' + diff + ' points with the lid'
      : diff < 0
        ? 'Try a different lid timing'
        : plan.practice && plan.bare === 100
          ? 'A beautifully smooth ride'
          : 'Can you save more soup?';
  print(label2, 540, 980, 47, 'Atkinson', teal);
  c.lineWidth = 3;
  c.setLineDash([12, 8]);
  c.beginPath();
  c.moveTo(91, 1026);
  c.lineTo(989, 1026);
  c.stroke();
  for (const [x, key, val] of [
    [234, 'MEDIAN', t.median + ' ms'],
    [540, 'PEAK', t.peak + ' ms'],
    [846, 'LID USED', (b.spent / HZ).toFixed(meta.duel != null ? 3 : 2) + ' s'],
  ]) {
    print(key, x, 1089, 26, 'Mono', teal);
    print(val, x, 1149, 44);
  }
  print(traceSource(t).toUpperCase(), 540, 1210, 29, 'Mono', teal);
  print('Can your Wi-Fi deliver soup?', 540, 1270, 43, 'Lilita', red);
  return paper;
}
export async function saveReceipt(b, plan, meta) {
  const paper = renderReceipt(b, plan, meta);
  const blob = await new Promise((resolve) => paper.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('PNG creation failed.');
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = 'jitter-diner-' + meta.score + '.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
