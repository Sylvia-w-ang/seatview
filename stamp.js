// Puts a fingerprint of every script and style in index.html, so browsers never mix old and new files after an update.
// Run `npm run stamp` after changing anything in public/; the tests fail if it was forgotten.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const at = f => new URL(f, import.meta.url), FILES = ['app', 'scene', 'store', 'venues', 'catalog', 'arenas', 'games', 'usmap', 'plans', 'buildings', 'arena', 'looks', 'real'].map(n => `public/${n}.js`);
export function stamped(html) {
  const tag = f => `${f}?v=${createHash('sha256').update(readFileSync(at(f))).digest('hex').slice(0, 10)}`;
  return html
    .replace(/(<script type="importmap">).*?(<\/script>)/s, (_, a, b) => a + JSON.stringify({ imports: Object.fromEntries(FILES.map(f => ['./' + f, './' + tag(f)])) }) + b)
    .replace(/public\/app\.js(\?v=\w+)?(?="><\/script>)/, () => tag('public/app.js'))
    .replace(/public\/style\.css(\?v=\w+)?(?=">)/, () => tag('public/style.css'));
}
if (process.argv[1] && import.meta.url.endsWith('/' + process.argv[1].split('/').pop())) writeFileSync(at('index.html'), stamped(readFileSync(at('index.html'), 'utf8')));
