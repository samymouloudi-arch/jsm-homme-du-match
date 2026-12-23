// Lit les stats des joueurs de La JSM ({nom: [matchs, buts, passes]}) et les scores sur vdmsl.com.
// Réponse gardée une heure par Netlify.
const PAGE = 'https://vdmsl.com/team/la-jsm/';
export const texte = s => s.replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();

export function lire(html) {
  const joueurs = {};
  for (const [t] of html.matchAll(/<table[^>]*sp-player-list[\s\S]*?<\/table>/g))
    for (const [r] of (t.split('<tbody')[1] ?? '').matchAll(/<tr[\s\S]*?<\/tr>/g)) {
      const c = k => texte(r.match(new RegExp(`<td[^>]*class="[^"]*data-${k}[ "][\\s\\S]*?</td>`))?.[0] ?? '');
      const v = ['appearances', 'goals', 'assists'].map(k => parseInt(c(k), 10));
      if (c('name') && v.every(Number.isFinite)) joueurs[c('name')] = v;
    }
  return Object.keys(joueurs).length ? joueurs : null;
}

// {20261214: ['La JSM', 'Broccoli FC', 0, 3]} : domicile, extérieur, buts. Seulement les matchs qui ont un score.
export function lireScores(html) {
  const scores = {};
  for (const [r] of html.matchAll(/<tr[^>]*sp-row[^>]*>[\s\S]*?<\/tr>/g)) {
    const d = r.match(/datetime="(\d{4})-(\d\d)-(\d\d)/), n = [...r.matchAll(/<span class="sp-result[^"]*">\s*(\d+)\s*<\/span>/g)].map(x => +x[1]);
    const e = texte(r.match(/<h4[^>]*sp-event-title[\s\S]*?<\/h4>/)?.[0] ?? '').split(' vs ');
    if (d && n.length === 2 && e.length === 2) scores[d[1] + d[2] + d[3]] = [...e, ...n];
  }
  return scores;
}

const erreur = m => Response.json({ erreur: m }, { status: 502, headers: { 'Cache-Control': 'no-store' } });

export default async () => {
  try {
    const r = await fetch(PAGE, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return erreur(`vdmsl.com ${r.status}`);
    const html = await r.text(), joueurs = lire(html);
    if (!joueurs) return erreur('tableau introuvable');
    return Response.json({ joueurs, scores: lireScores(html), le: new Date().toISOString() }, {
      headers: { 'Cache-Control': 'public, max-age=300', 'Netlify-CDN-Cache-Control': 'public, durable, max-age=3600, stale-while-revalidate=86400' } });
  } catch { return erreur('vdmsl.com ne répond pas'); }
};
