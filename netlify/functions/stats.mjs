// Lit les stats publiques des joueurs de La JSM sur vdmsl.com : {nom: [matchs, buts, passes]}.
// Réponse gardée une heure par Netlify.
const PAGE = 'https://vdmsl.com/team/la-jsm/';
const texte = s => s.replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();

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

const erreur = m => Response.json({ erreur: m }, { status: 502, headers: { 'Cache-Control': 'no-store' } });

export default async () => {
  try {
    const r = await fetch(PAGE, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return erreur(`vdmsl.com ${r.status}`);
    const joueurs = lire(await r.text());
    if (!joueurs) return erreur('tableau introuvable');
    return Response.json({ joueurs, le: new Date().toISOString() }, {
      headers: { 'Cache-Control': 'public, max-age=300', 'Netlify-CDN-Cache-Control': 'public, durable, max-age=3600, stale-while-revalidate=86400' } });
  } catch { return erreur('vdmsl.com ne répond pas'); }
};
