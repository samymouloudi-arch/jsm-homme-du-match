// Lit le classement public de la division de La JSM sur vdmsl.com.
// Réponse gardée une heure par Netlify : la ligue n'est presque pas sollicitée.
const URL_LIGUE = 'https://vdmsl.com/vdmsl-contenders-cup/';
const texte = s => s.replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();

export function lire(html) {
  for (const [t] of html.matchAll(/<table[^>]*sp-league-table[\s\S]*?<\/table>/g)) {
    const rows = [...t.matchAll(/<tr[^>]*sp-row-no[\s\S]*?<\/tr>/g)].map(([r]) => {
      const c = k => texte(r.match(new RegExp(`<td[^>]*class="[^"]*data-${k}[ "][\\s\\S]*?</td>`))?.[0] ?? '');
      return [c('name'), ...['p', 'w', 'd', 'l', 'f', 'a', 'pts'].map(k => parseInt(c(k), 10))];
    });
    if (rows.some(r => r[0] === 'La JSM') && rows.every(r => r[0] && r.slice(1).every(Number.isFinite))) return rows;
  }
  return null;
}

export default async () => {
  try {
    const r = await fetch(URL_LIGUE, { signal: AbortSignal.timeout(8000) });
    const rows = r.ok ? lire(await r.text()) : null;
    if (rows) return Response.json({ rows, le: new Date().toISOString() }, {
      headers: { 'Cache-Control': 'public, max-age=300', 'Netlify-CDN-Cache-Control': 'public, durable, max-age=3600, stale-while-revalidate=86400' } });
    return Response.json({ erreur: r.ok ? 'tableau introuvable' : `vdmsl.com ${r.status}` }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return Response.json({ erreur: 'vdmsl.com ne répond pas' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
};
