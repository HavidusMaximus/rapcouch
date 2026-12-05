// Baut die Seite für den Upload zu OVH in den Ordner dist/:
// HTML, CSS und JavaScript werden komprimiert und schwer lesbar gemacht.
// Namen auf oberster Ebene bleiben erhalten, weil die Dateien sich gegenseitig
// über globale Namen aufrufen (und HTML-Attribute wie onclick="...").
//
// Aufruf: npm run build

import { readFile, writeFile, mkdir, rm, copyFile, readdir } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { minify as minifyHtml } from 'html-minifier-terser';
import { minify as minifyJs } from 'terser';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'dist');

// Nur diese Dateien kommen auf den Server (keine Tests, Regeln, Notizen usw.).
const ASSETS = ['.htaccess', 'qr-support.png', 'qr-couch.png'];

const terserOptions = {
  ecma: 2020,
  compress: { passes: 2 },
  mangle: true,           // lokale Namen kürzen
  toplevel: false,        // globale Namen behalten
  format: { comments: false },
};

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  const files = await readdir(ROOT);
  let count = 0;

  for (const f of files) {
    const src = join(ROOT, f);
    const ext = extname(f);
    if (ext === '.html') {
      const html = await readFile(src, 'utf8');
      // Schutz: Impressum/Datenschutz nie mit Platzhaltern veröffentlichen.
      const open = html.match(/\{\{[A-Z_]+\}\}/g);
      if (open) throw new Error(`${f} enthält noch Platzhalter: ${[...new Set(open)].join(', ')}`);
      const out = await minifyHtml(html, {
        collapseWhitespace: true,
        conservativeCollapse: true,
        removeComments: true,
        minifyCSS: true,
        minifyJS: terserOptions,
      });
      await writeFile(join(OUT, f), out);
      count++;
    } else if (ext === '.js') {
      const js = await readFile(src, 'utf8');
      const res = await minifyJs(js, terserOptions);
      await writeFile(join(OUT, f), res.code);
      count++;
    }
  }

  for (const a of ASSETS) {
    await copyFile(join(ROOT, a), join(OUT, a));
    count++;
  }

  console.log(`dist/ fertig: ${count} Dateien`);
}

main().catch((e) => { console.error(e); process.exit(1); });
