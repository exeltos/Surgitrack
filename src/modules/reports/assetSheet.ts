import {displayAssetName} from '../../core/demoNames';
import {escapeHtml} from '../../core/escapeHtml';
import {formatExpiry, sterilizedOnOf} from '../../core/sterileExpiry';
import {movementText} from '../../core/movementText';
import {printHospital, printedLine} from '../../core/printStamp';
import {statusLabel} from '../../components/ui/statusLabel';
import {getI18nLang, tr, trData} from '../../i18n';
import type {AssetPhoto, Issue, Movement} from '../../types/domain';
import {sortableTime} from './reportsMeta';

/** What a Set or an instrument holds that the sheet shows (the fields both have, and those of each). */
export type SheetAsset = {
  barcode: string;
  name: string;
  code?: string;
  manufacturer?: string;
  serialNumber?: string;
  specialty?: string;
  department?: string;
  state: string;
  uses?: number;
  maxUses?: number;
  wearCheck?: boolean;
  sterilizations?: number;
  purchaseDate?: string;
  warrantyUntil?: string;
  cost?: number;
  notes?: string;
  ownership?: string;
  ownerName?: string;
  shelfLifeMonths?: number;
  sterileUntil?: string;
  sterilizedOn?: string;
  sterilizedTime?: string;
  retiredAt?: string;
  retiredReason?: string;
  photos?: AssetPhoto[];
  expected?: number;
  actual?: number;
};
export type SheetMember = {barcode: string; name: string; uses?: number; maxUses?: number; state: string};

export type AssetSheetData = {
  kind: 'SET' | 'TOOL';
  asset: SheetAsset;
  /** The Set an instrument belongs to (its barcode and name), or «Μεμονωμένο». */
  setLabel?: string;
  /** A Set's instruments. */
  members?: SheetMember[];
  /** Its movements (and, for an instrument of a Set, its Set's), the newest first. */
  movements: Array<Movement & {ofSet?: boolean}>;
  issues: Issue[];
  hospital?: string;
  /** Ids of movements undone later (a wrong patient code): their uses did not happen. */
  undone?: Set<string>;
};

const MOVEMENTS_SHOWN = 25;
const USES_SHOWN = 50;
const OWNERSHIP: Record<string, string> = {HOSPITAL: 'Νοσοκομείο', DOCTOR: 'Ιατρός', OTHER: 'Άλλο'};
/** «Νοσοκομείο», or «Ιατρός · name» (as on the item's page). */
const ownershipText = (asset: SheetAsset) => {
  const kind = asset.ownership && OWNERSHIP[asset.ownership];
  if (!kind) return asset.ownerName;
  return asset.ownerName && asset.ownership !== 'HOSPITAL' ? `${tr(kind)} · ${asset.ownerName}` : tr(kind);
};
const dash = (value: unknown) => (value === undefined || value === null || value === '' ? '—' : String(value));

/**
 * The full sheet of one Set or instrument (A4, for print or PDF): its details, uses and sterility, its latest
 * uses on patients (patient code, department, who recorded it), its latest movements and its reports; a Set lists
 * its instruments too.
 */
export function assetSheetHtml({kind, asset, setLabel, members, movements, issues, hospital, undone}: AssetSheetData) {
  const field = (label: string, value: unknown) =>
    `<div class="f"><b>${escapeHtml(label)}</b><span>${escapeHtml(dash(value))}</span></div>`;
  const sterilizedOn = sterilizedOnOf(asset);
  const usesText =
    asset.maxUses !== undefined && asset.maxUses !== null
      ? `${asset.uses ?? 0} / ${asset.maxUses} · ${tr('Υπόλοιπο')} ${Math.max(0, asset.maxUses - (asset.uses ?? 0))}`
      : asset.wearCheck
        ? `${asset.uses ?? 0} · ${tr('Με έλεγχο φθοράς')}`
        : asset.uses !== undefined
          ? `${asset.uses} · ${tr('Χωρίς όριο')}`
          : undefined;
  const details = [
    field(tr('Τύπος'), kind === 'SET' ? tr('Σετ') : tr('Εργαλείο')),
    field(tr('Κωδικός'), asset.code),
    field(tr('Κατασκευαστής'), trData(asset.manufacturer)),
    kind === 'TOOL' ? field(tr('Σειριακός αριθμός'), asset.serialNumber) : '',
    field(tr('Ειδικότητα'), trData(asset.specialty)),
    field(tr('Τμήμα'), trData(asset.department)),
    kind === 'TOOL' ? field(tr('Σετ'), setLabel) : '',
    kind === 'SET' ? field(tr('Εργαλεία'), `${asset.actual ?? 0} / ${asset.expected ?? 0}`) : '',
    field(tr('Θέση τώρα'), statusLabel(asset.state)),
    field(tr('Ιδιοκτησία'), ownershipText(asset)),
    kind === 'TOOL' ? field(tr('Ημερομηνία αγοράς'), asset.purchaseDate && formatExpiry(asset.purchaseDate)) : '',
    kind === 'TOOL' ? field(tr('Εγγύηση έως'), asset.warrantyUntil && formatExpiry(asset.warrantyUntil)) : '',
    kind === 'TOOL' ? field(tr('Κόστος'), asset.cost !== undefined ? `${asset.cost} €` : undefined) : '',
  ].join('');
  const usage = [
    field(tr('Χρήσεις'), usesText),
    kind === 'TOOL' ? field(tr('Αποστειρώσεις'), asset.sterilizations) : '',
    field(tr('Διάρκεια'), asset.shelfLifeMonths ? tr('{0} μήνες', asset.shelfLifeMonths) : undefined),
    field(
      tr('Αποστείρωση'),
      sterilizedOn ? [formatExpiry(sterilizedOn), asset.sterilizedTime].filter(Boolean).join(' ') : undefined,
    ),
    field(tr('Λήξη'), asset.sterileUntil && formatExpiry(asset.sterileUntil)),
    asset.retiredAt ? field(tr('Εκτός χρήσης από'), asset.retiredAt) : '',
    asset.retiredReason ? field(tr('Αιτία'), asset.retiredReason) : '',
  ].join('');
  const photo = asset.photos?.find(p => p.dataUrl?.startsWith('data:image/'));
  const table = (headers: string[], rows: string[][], empty: string) =>
    rows.length
      ? `<table><thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows
          .map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`
      : `<p class="empty">${escapeHtml(empty)}</p>`;
  const memberRows = (members || []).map(m => [
    m.barcode,
    displayAssetName(m.name),
    m.maxUses !== undefined && m.maxUses !== null ? `${m.uses ?? 0} / ${m.maxUses}` : dash(m.uses),
    statusLabel(m.state),
  ]);
  const shown = [...movements].sort((a, b) => sortableTime(b.at) - sortableTime(a.at)).slice(0, MOVEMENTS_SHOWN);
  const movementRows = shown.map(m => [
    m.at,
    `${movementText(m.status)}${m.ofSet ? ` (${tr('Σετ')})` : ''}`,
    `${trData(m.from) || '—'} → ${trData(m.to) || '—'}`,
    dash(m.by),
  ]);
  // One line per patient and day (a use records more than one movement with its patient code); undone ones are left out.
  const seen = new Set<string>();
  const useRows = [...movements]
    .filter(m => m.patientCode && !m.undoes && !undone?.has(m.id))
    .sort((a, b) => sortableTime(b.at) - sortableTime(a.at))
    .filter(m => {
      const key = `${m.patientCode!.trim().toUpperCase()}|${m.at.split(' ')[0]}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map(m => [m.at, m.patientCode!, `${trData(m.from) || '—'}${m.ofSet ? ` (${tr('Σετ')})` : ''}`, dash(m.by)]);
  const issueRows = issues.map(i => [
    i.created,
    trData(i.type),
    i.status === 'OPEN' ? tr('Ανοικτή') : tr('Επιλυμένη'),
    dash(i.note),
  ]);
  const title = displayAssetName(asset.name);
  return `<!doctype html><html lang="${getI18nLang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(`${asset.barcode} ${title}`)}</title><style>@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172b38;margin:0;font-size:9.5pt;line-height:1.35}@media screen{body{padding:10mm 12mm}}.head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;border-bottom:1px solid #d8e1e5;padding-bottom:5mm;margin-bottom:2mm}.brand{font-size:13pt;font-weight:800;color:#153f51}.eyebrow{font-size:7.5pt;letter-spacing:.08em;text-transform:uppercase;color:#687b87;margin-top:2mm}h1{font-size:16pt;margin:1.5mm 0 1mm}.code{font-family:monospace;font-weight:700;color:#1f6f86}.meta{text-align:right;color:#72838d;font-size:8pt}.photo{max-width:38mm;max-height:30mm;border-radius:2mm;border:1px solid #d8e1e5;margin-top:2mm}h2{font-size:10pt;margin:8mm 0 3mm;color:#153f51;text-transform:uppercase;letter-spacing:.05em}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:0 6mm;border:1px solid #d8e1e5;border-radius:2mm;padding:1mm 4mm}.f{padding:3mm 0;border-bottom:1px solid #eef2f4}.f b{display:block;font-size:7pt;color:#687b87;text-transform:uppercase;letter-spacing:.04em;margin-bottom:1mm}.f span{font-size:10pt}table{width:100%;border-collapse:collapse}th{text-align:left;background:#f1f5f7;color:#526975;font-size:7.5pt;padding:2mm 3mm;border-bottom:.4mm solid #c9d5da}td{padding:2.2mm 3mm;border-bottom:.2mm solid #e3eaed;vertical-align:top}.empty{color:#81909a;margin:0}.notes{white-space:pre-line;border:1px solid #d8e1e5;border-radius:2mm;padding:3mm 4mm;margin:0}.more{color:#72838d;font-size:8pt;margin:1mm 0 0}</style></head><body><div class="head"><div><div class="brand">${escapeHtml(printHospital(hospital))}</div><div class="eyebrow">${escapeHtml(kind === 'SET' ? tr('Καρτέλα Σετ') : tr('Καρτέλα εργαλείου'))}</div><h1>${escapeHtml(title)}</h1><div class="code">${escapeHtml(asset.barcode)}</div></div><div class="meta">${escapeHtml(printedLine())}${photo ? `<br><img class="photo" src="${escapeHtml(photo.dataUrl)}" alt="">` : ''}</div></div><h2>${escapeHtml(tr('Στοιχεία'))}</h2><div class="grid">${details}</div><h2>${escapeHtml(tr('Χρήσεις & αποστείρωση'))}</h2><div class="grid">${usage}</div>${asset.notes ? `<h2>${escapeHtml(tr('Σημειώσεις'))}</h2><p class="notes">${escapeHtml(asset.notes)}</p>` : ''}${kind === 'SET' ? `<h2>${escapeHtml(tr('Εργαλεία του Σετ'))} · ${memberRows.length}</h2>${table(['Barcode', tr('Ονομασία'), tr('Χρήσεις'), tr('Θέση τώρα')], memberRows, tr('Δεν υπάρχουν εργαλεία.'))}` : ''}<h2>${escapeHtml(tr('Χρήσεις σε ασθενείς'))} · ${useRows.length}</h2>${table([tr('Ημερομηνία'), tr('Κωδικός ασθενούς'), tr('Τμήμα'), tr('Ποιος')], useRows.slice(0, USES_SHOWN), tr('Δεν υπάρχουν χρήσεις.'))}${useRows.length > USES_SHOWN ? `<p class="more">${escapeHtml(tr('Οι τελευταίες {0} από {1} χρήσεις.', USES_SHOWN, useRows.length))}</p>` : ''}<h2>${escapeHtml(tr('Ιστορικό'))}</h2>${table([tr('Ημερομηνία'), tr('Κίνηση'), tr('Από → Σε'), tr('Ποιος')], movementRows, tr('Δεν υπάρχουν κινήσεις.'))}${movements.length > MOVEMENTS_SHOWN ? `<p class="more">${escapeHtml(tr('Οι τελευταίες {0} από {1} κινήσεις.', MOVEMENTS_SHOWN, movements.length))}</p>` : ''}<h2>${escapeHtml(tr('Βλάβες & απώλειες'))}</h2>${table([tr('Ημερομηνία'), tr('Τύπος'), tr('Κατάσταση'), tr('Παρατήρηση')], issueRows, tr('Δεν υπάρχουν αναφορές.'))}</body></html>`;
}
