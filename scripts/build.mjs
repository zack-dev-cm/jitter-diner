import { build } from 'esbuild';
import { readFile, writeFile, readdir } from 'node:fs/promises';

const read = (path) => readFile(path, 'utf8');
const { version } = JSON.parse(await read('package.json'));
const code = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  write: false,
  charset: 'utf8',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
});
const meta = [
  ['Lilita', 'LilitaOne-Regular', 400],
  ['Atkinson', 'AtkinsonHyperlegible-Regular', 400],
  ['Atkinson', 'AtkinsonHyperlegible-Bold', 700],
  ['Mono', 'DMMono-Medium', 400],
];
const faces = await Promise.all(
  meta.map(async ([name, file, weight]) => {
    const bytes = (await readFile('src/fonts/' + file + '.ttf')).toString('base64');
    return (
      '@font-face{font-family:' +
      name +
      ';font-weight:' +
      weight +
      ';font-display:swap;src:url(data:font/ttf;base64,' +
      bytes +
      ') format("truetype")}'
    );
  }),
);
const fonts = faces.join('\n');
const licenses = await Promise.all(
  (await readdir('src/fonts'))
    .filter((x) => x.endsWith('.license'))
    .sort()
    .map((x) => read('src/fonts/' + x)),
);
const svg = (await read('src/bowl.svg')).trim();
const css = (await read('src/style.css')).replace('@FONTS@', () => fonts);
const html =
  (await read('src/page.html'))
    .replace('@CSS@', () => css)
    .replace('@LOGO@', () => svg)
    .replace('@ICON@', () => encodeURIComponent(svg))
    .replaceAll('@VERSION@', version)
    .replace('@JS@', () => code.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')) +
  '\n<!-- Bundled typeface licenses\n' +
  licenses.join('\n').replaceAll('--', '- -') +
  '-->\n';
await writeFile('index.html', html);
console.log(
  'Jitter Diner ' + version + ' · index.html · ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB',
);
