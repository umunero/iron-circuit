import fs from 'node:fs'
import { build } from 'esbuild'
const read = (p) => fs.readFileSync(p, 'utf8'),
  data = (p, m) => 'data:' + m + ';base64,' + fs.readFileSync(p).toString('base64')
const bundle = await build({
  entryPoints: ['game.js'],
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'none',
  target: 'es2020',
})
const fonts = [
  ['anton', '400', 'normal', 'Title'],
  ['barlow-condensed', '700', 'normal', 'Label'],
  ['barlow-condensed', '800', 'italic', 'Names'],
  ['barlow', '600', 'normal', 'Body'],
]
const css = fonts
  .map(
    ([font, wt, variant, name]) =>
      '@font-face{font-family:' +
      name +
      ';src:url(' +
      data(
        'node_modules/@fontsource/' + font + '/files/' + font + '-latin-' + wt + '-' + variant + '.woff2',
        'font/woff2',
      ) +
      ') format("woff2");font-display:swap}',
  )
  .join('')
const licenses = [
  'three',
  'cannon-es',
  '@fontsource/anton',
  '@fontsource/barlow-condensed',
  '@fontsource/barlow',
]
  .map((m) => read('node_modules/' + m + '/LICENSE'))
  .join('\n')
const out =
  read('index.html')
    .replace('/*fonts*/', () => css)
    .replace('/*style*/', () => read('style.css'))
    .replace('arena.webp', () => data('arena.webp', 'image/webp'))
    .replace('/*entry*/', () => bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')) +
  '\n<!--\n' +
  licenses.replaceAll('--', '—') +
  '\n-->\n'
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync('dist/Iron Circuit.html', out)
