// Prépare public/donnees/*.json pour GitHub Pages, avec le même code que les fonctions Netlify.
// Si vdmsl.com ne répond pas, on garde la dernière version publiée ; sinon le site utilise sa copie de secours.
import { mkdir, writeFile } from 'node:fs/promises';
import classement from './netlify/functions/classement.mjs';
import stats, { lire, lireScores, texte } from './netlify/functions/stats.mjs';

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

// Prochain adversaire : derniers résultats et meilleur buteur, lus sur sa page d'équipe.
async function adversaire() {
  const lit = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.text(); };
  const nous = await lit('https://vdmsl.com/team/la-jsm/'), ligue = await lit('https://vdmsl.com/vdmsl-contenders-cup/');
  const prochain = [...nous.matchAll(/<tr[^>]*sp-row[^>]*>[\s\S]*?<\/tr>/g)].map(([r]) => ({
    t: Date.parse(r.match(/content="([^"]+)"/)?.[1] ?? ''), e: texte(r.match(/<h4[^>]*sp-event-title[\s\S]*?<\/h4>/)?.[0] ?? '').split(' vs ') }))
    .filter(x => x.t > Date.now() && x.e.length === 2 && x.e.includes('La JSM')).sort((a, b) => a.t - b.t)[0];
  if (!prochain) return null;
  const nom = prochain.e.find(n => n !== 'La JSM');
  const page = [...ligue.matchAll(/<a href="(https:\/\/vdmsl\.com\/team\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].find(([, , n]) => texte(n) === nom)?.[1];
  if (!page) throw new Error(`page de ${nom} introuvable`);
  const html = await lit(page), joueurs = Object.entries(lire(html) ?? {}).map(([n, [m, b, p]]) => ({ n, m, b, p })).sort((a, b) => b.b - a.b || b.p - a.p);
  return { nom, page, scores: Object.fromEntries(Object.entries(lireScores(html)).filter(([, s]) => s.includes(nom))), buteur: joueurs[0]?.b ? joueurs[0] : null, le: new Date().toISOString() };
}
try {
  const a = await adversaire();
  if (a) { await writeFile('public/donnees/adversaire.json', JSON.stringify(a)); console.log('adversaire', a.nom, Object.keys(a.scores).length, 'matchs', a.buteur?.n); }
} catch (e) {
  console.log(`::warning::adversaire : ${e.message}`);
  const r = await fetch(`${SITE}donnees/adversaire.json`).catch(() => null);
  if (r?.ok) await writeFile('public/donnees/adversaire.json', JSON.stringify(await r.json()));
}

// Fiche de chaque match joué : terrain, présents, buts et passes. Les fiches déjà publiées sont réutilisées,
// sauf les deux dernières, que la ligue peut encore corriger. On lit aussi le terrain du prochain match.
export function lireFiche(html) {
  const tables = [...html.matchAll(/<h4 class="sp-table-caption">([^<]*)<\/h4>\s*<div class="sp-table-wrapper">\s*(<table class="sp-event-performance[\s\S]*?<\/table>)/g)];
  const t = tables.find(([, n]) => texte(n) === 'La JSM')?.[2] ?? '';
  const joueurs = [...t.matchAll(/<tr class="(?:lineup|sub)[\s\S]*?<\/tr>/g)].map(([r]) => ({
    n: texte(r.match(/<td class="data-name"[\s\S]*?<\/td>/)?.[0] ?? ''), b: (r.match(/title="Goal"/g) ?? []).length, p: (r.match(/title="Assist"/g) ?? []).length })).filter(j => j.n);
  return { terrain: texte(html.match(/sp-event-venue">\s*<thead>\s*<tr>\s*(<th[\s\S]*?<\/th>)/)?.[1] ?? ''), joueurs };
}
async function matchs() {
  const lit = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.text(); };
  const avant = await fetch(`${SITE}donnees/matchs.json`).then(r => r.ok ? r.json() : {}).catch(() => ({})), out = { ...avant };
  const M = [...new Map([...(await lit('https://vdmsl.com/team/la-jsm/')).matchAll(/<tr[^>]*sp-row[^>]*>[\s\S]*?<\/tr>/g)].map(([r]) => {
    const d = r.match(/datetime="(\d{4})-(\d\d)-(\d\d)/), u = r.match(/https:\/\/vdmsl\.com\/event\/\d+\//)?.[0];
    return d && u ? [d[1] + d[2] + d[3], { u, t: Date.parse(r.match(/content="([^"]+)"/)?.[1] ?? '') }] : null;
  }).filter(Boolean))].sort((a, b) => a[1].t - b[1].t);
  const joues = M.filter(([, m]) => m.t < Date.now()), prochain = M.find(([, m]) => m.t >= Date.now()), recents = joues.slice(-2);
  for (const [d, m] of [...joues.filter(x => recents.includes(x) || !avant[x[0]]?.joueurs?.length), ...prochain ? [prochain] : []]) {
    try { out[d] = { url: m.u, ...lireFiche(await lit(m.u)) }; } catch (e) { console.log(`::warning::fiche ${d} : ${e.message}`); }
  }
  return out;
}
try {
  const m = await matchs();
  await writeFile('public/donnees/matchs.json', JSON.stringify(m));
  console.log('fiches', Object.entries(m).map(([d, f]) => `${d}:${f.terrain}:${f.joueurs.map(j => `${j.n} ${j.b}/${j.p}`).join(',')}`).join(' | '));
} catch (e) { console.log(`::warning::fiches : ${e.message}`); }
