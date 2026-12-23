// Prépare public/donnees/*.json pour GitHub Pages, avec le même code que les fonctions Netlify.
// Si vdmsl.com ne répond pas, on garde la dernière version publiée ; sinon le site utilise sa copie de secours.
import { mkdir, writeFile } from 'node:fs/promises';
import classement from './netlify/functions/classement.mjs';
import stats from './netlify/functions/stats.mjs';

const SITE = process.env.SITE ?? 'https://samymouloudi-arch.github.io/jsm-homme-du-match/';
await mkdir('public/donnees', { recursive: true });
for (const [n, f] of Object.entries({ classement, stats })) {
  let r = await f();
  if (!r.ok) {
    console.log(`::warning::${n} : ${(await r.json()).erreur}`);
    r = await fetch(`${SITE}donnees/${n}.json`).catch(() => null);
  }
  if (r?.ok) { await writeFile(`public/donnees/${n}.json`, JSON.stringify(await r.json())); console.log(n, 'ok'); }
}
