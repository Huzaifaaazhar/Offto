// Writes the hosted copies of the privacy policy and the terms, from the same files the app shows:
//   public/privacy.html, public/terms.html      (Expo copies /public next to the web build; the stores want a public URL)
//   docs/release/privacy-policy.md, docs/release/terms-and-conditions.md
// Run after editing src/legal/*.json or src/config/legal.json:   node scripts/build-legal.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ts = createRequire(import.meta.url)('typescript');
const src = fs.readFileSync(path.join(root, 'src/legal/compose.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const mod = { exports: {} };
vm.runInNewContext(js, { module: mod, exports: mod.exports });
const { compose, runs } = mod.exports;

const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const settings = read('src/config/legal.json');
const docs = { privacy: read('src/legal/privacy.json'), terms: read('src/legal/terms.json') };

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = (t) => runs(t).map((r) => (r.b ? `<strong>${esc(r.t)}</strong>` : esc(r.t))).join('');
const md = (t) => runs(t).map((r) => (r.b ? `**${r.t}**` : r.t)).join('');

const page = (d) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(d.title)} · Offto</title>
<style>
:root{color-scheme:light dark;--bg:#f2eee5;--ink:#17130f;--muted:#5d554b;--line:#d9d2c3}
@media(prefers-color-scheme:dark){:root{--bg:#14110e;--ink:#f1ece2;--muted:#b3aa9b;--line:#3a342c}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:42rem;margin:0 auto;padding:3rem 1.25rem 5rem}
h1{font:400 2.6rem/1.1 Georgia,'Times New Roman',serif;margin:.2em 0 .3em}
h2{font-size:1.1rem;margin:2.2rem 0 .4rem;padding-top:1.2rem;border-top:1px solid var(--line)}
p,li{margin:.5em 0}.meta{color:var(--muted);font-size:.9rem;margin:0}.summary{font-size:1.1rem}
.kicker{letter-spacing:.14em;text-transform:uppercase;font-size:.75rem;color:var(--muted)}
</style></head><body><main>
<div class="kicker">Offto</div>
<h1>${esc(d.title)}</h1>
${d.meta.map((m) => `<p class="meta">${esc(m)}</p>`).join('\n')}
<p class="summary">${html(d.summary)}</p>
${d.sections.map((s) => `<h2>${esc(s.heading)}</h2>\n${(s.body ?? []).map((p) => `<p>${html(p)}</p>`).join('\n')}${s.bullets ? `\n<ul>\n${s.bullets.map((b) => `<li>${html(b)}</li>`).join('\n')}\n</ul>` : ''}`).join('\n')}
</main></body></html>
`;

const markdown = (d) => `# Offto ${d.title.toLowerCase()}

> Generated from \`src/legal/*.json\` by \`node scripts/build-legal.mjs\`. Edit those files, not this one. This is a plain-language draft of what the app does today; have someone qualified review it before you publish, and update it when the app's behaviour changes.

${d.meta.join('  \n')}

${md(d.summary)}

${d.sections.map((s) => `## ${s.heading}\n${(s.body ?? []).map(md).join('\n\n')}${s.bullets ? `\n\n${s.bullets.map((b) => `- ${md(b)}`).join('\n')}` : ''}`).join('\n\n')}
`;

fs.mkdirSync(path.join(root, 'public'), { recursive: true });
for (const [kind, file, mdFile] of [['privacy', 'privacy.html', 'privacy-policy.md'], ['terms', 'terms.html', 'terms-and-conditions.md']]) {
  const d = compose(kind, docs[kind], settings);
  fs.writeFileSync(path.join(root, 'public', file), page(d));
  fs.writeFileSync(path.join(root, 'docs/release', mdFile), markdown(d));
  console.log('wrote public/' + file + ' and docs/release/' + mdFile);
}
