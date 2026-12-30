import { fmt, formatDate, formatUnits, type Strings } from './i18n';
import { readingsOf, toKey, track, type Meter, type Photos, type State } from './power';

export const meterName = (t: Strings, s: State, m: Meter) => m.name || `${t.meter} ${s.meters.indexOf(m) + 1}`;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const cells = (tag: string, list: string[]) => `<tr>${list.map((c) => `<${tag}>${escape(c)}</${tag}>`).join('')}</tr>`;

/** The readings of one meter, newest first, then their photos. */
export function readingsHtml(t: Strings, s: State, meter: Meter, photos: Photos) {
  const all = readingsOf(s, meter.id);
  const { units } = track(all);
  const list = [...all].reverse();
  const day = (key: string) => formatDate(s.lang, key);
  const row = (r: (typeof list)[number]) => [
    day(r.date),
    formatUnits(r.value),
    units.has(r.id) ? formatUnits(units.get(r.id)!) : '',
    r.change === 'none' ? '' : t[`change_${r.change}`],
  ];
  const pictures = list.filter((r) => r.photo && photos[r.photo]);
  return `<!doctype html><html lang="${s.lang}"><head><meta charset="utf-8"><style>
    @page { margin: 16mm }
    body { font-family: sans-serif; font-size: 10pt; color: #111 }
    h1 { font-size: 18pt; margin: 0 0 4pt } p { margin: 0 0 8pt; color: #444 }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14pt }
    th, td { text-align: left; padding: 4pt 5pt; border-bottom: 1px solid #ccc }
    thead { display: table-header-group } tr, figure { break-inside: avoid }
    figure { display: inline-block; width: 47%; margin: 0 2% 12pt 0; vertical-align: top }
    img { width: 100%; max-height: 95mm; object-fit: contain; object-position: left } figcaption { font-weight: bold; margin-bottom: 3pt }
  </style></head><body>
    <h1>${escape(t.pdfTitle)}</h1>
    <p>${escape([meterName(t, s, meter), `${t.tariff} ${meter.tariff}`, fmt(t.pdfMade, { d: day(toKey(new Date())) })].join(' · '))}</p>
    <table><thead>${cells('th', [t.date, 'kWh', t.pdfUnits, ''])}</thead><tbody>${list.map((r) => cells('td', row(r))).join('')}</tbody></table>
    ${pictures.map((r) => `<figure><figcaption>${escape(fmt(t.pdfPhoto, { d: day(r.date), n: formatUnits(r.value) }))}</figcaption><img src="data:image/${/\.(png|webp|heic)$/i.exec(r.photo!)?.[1].toLowerCase() ?? 'jpeg'};base64,${photos[r.photo!]}"></figure>`).join('')}
    <p>${escape(t.pdfNote)}</p>
  </body></html>`;
}
