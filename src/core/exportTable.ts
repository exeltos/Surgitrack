/**
 * Exports of on-screen lists as real documents: an Excel workbook (.xlsx) with the data, and a
 * formatted report page for printing or saving as PDF. Both are built from the rows, never from
 * a picture of the screen.
 */
import {escapeHtml as html} from './escapeHtml';
import {markPrintHtml, markTable} from './sampleDataMark';
import {printHospital, printedLine} from './printStamp';

export type ExportTable = {
  /** Document title, e.g. "Ιστορικό κινήσεων". */
  title: string;
  /** One line under the title: hospital, filters in use, record count. */
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  /** A totals line under the rows (bold, outside the filter in Excel); same columns as the rows. */
  totals?: Array<string | number>;
  /**
   * A bold band across the table before row `before` (an index into `rows`), to tell one part of the list from the
   * next. Excel and the printed page show it; the CSV, which is data for other programs, leaves it out.
   */
  sections?: Array<{before: number; title: string}>;
};

const xml = (value: string | number) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Characters Excel refuses inside XML.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

const column = (index: number) => {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
const crc32 = (bytes: Uint8Array) => {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

/** A zip archive without compression: enough for an .xlsx (or a folder of them) and needs no library. */
const zipParts = (files: Array<{name: string; content: string | Uint8Array}>) => {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return [...parts, ...central, new Uint8Array(end.buffer)];
};
const zip = (files: Array<{name: string; content: string}>) =>
  new Blob(zipParts(files) as BlobPart[], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});

const sheetXml = (table: ExportTable) => {
  const width = table.headers.length;
  const lengths = table.headers.map((header, i) =>
    Math.min(
      60,
      Math.max(
        header.length,
        String(table.totals?.[i] ?? '').length,
        ...table.rows.map(row => String(row[i] ?? '').length),
      ) + 2,
    ),
  );
  // Text goes in as an inline string: Excel shows it as text and never evaluates it, even when it starts
  // with = + - or @, so exported records cannot carry formulas. Never write text cells as <f>.
  const cell = (value: string | number, ref: string, style: number) =>
    typeof value === 'number'
      ? `<c r="${ref}" s="${style}"><v>${value}</v></c>`
      : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
  const titleRow = `<row r="1">${cell(table.title, 'A1', 1)}</row>`;
  const subtitleRow = `<row r="2">${cell(table.subtitle || '', 'A2', 2)}</row>`;
  const headerRow = `<row r="4">${table.headers.map((h, i) => cell(h, `${column(i)}4`, 3)).join('')}</row>`;
  // A section band is a row of its own before the data row it names, so the rows after it move down by one.
  const bands = new Map((table.sections || []).map(section => [section.before, section.title]));
  let rowNumber = 4;
  const bodyRows = table.rows
    .map((row, r) => {
      let out = '';
      const band = bands.get(r);
      if (band !== undefined) {
        rowNumber += 1;
        out += `<row r="${rowNumber}">${table.headers
          .map((_, i) => cell(i === 0 ? band : '', `${column(i)}${rowNumber}`, 4))
          .join('')}</row>`;
      }
      rowNumber += 1;
      const n = rowNumber;
      return out + `<row r="${n}">${row.map((v, i) => cell(v ?? '', `${column(i)}${n}`, 0)).join('')}</row>`;
    })
    .join('');
  // The totals sit two rows under the data, so a filter on the data never hides or moves them.
  const totalsRowNumber = rowNumber + 2;
  const totalsRow = table.totals
    ? `<row r="${totalsRowNumber}">${table.totals.map((v, i) => cell(v ?? '', `${column(i)}${totalsRowNumber}`, 4)).join('')}</row>`
    : '';
  const last = `${column(width - 1)}${Math.max(4, rowNumber)}`;
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    `<cols>${lengths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData>${titleRow}${subtitleRow}${headerRow}${bodyRows}${totalsRow}</sheetData>` +
    `<autoFilter ref="A4:${last}"/>` +
    '</worksheet>'
  );
};

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="5"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="15"/><name val="Calibri"/></font>' +
  '<font><i/><sz val="10"/><color rgb="FF5B6B75"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF1D6B7A"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF4F6"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top style="thin"><color rgb="FF1D6B7A"/></top><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="3" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
  '<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';

// Greek letters in Latin, so the file name survives every browser and file system.
const LATIN: Record<string, string> = {
  α: 'a',
  β: 'v',
  γ: 'g',
  δ: 'd',
  ε: 'e',
  ζ: 'z',
  η: 'i',
  θ: 'th',
  ι: 'i',
  κ: 'k',
  λ: 'l',
  μ: 'm',
  ν: 'n',
  ξ: 'x',
  ο: 'o',
  π: 'p',
  ρ: 'r',
  σ: 's',
  ς: 's',
  τ: 't',
  υ: 'y',
  φ: 'f',
  χ: 'ch',
  ψ: 'ps',
  ω: 'o',
};
const safeName = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('')
    .map(ch => {
      const latin = LATIN[ch.toLowerCase()];
      if (!latin) return ch;
      return ch === ch.toLowerCase() ? latin : latin[0].toUpperCase() + latin.slice(1);
    })
    .join('')
    .replace(/[^A-Za-z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 80) || 'SurgiTrack';

const today = () => new Date().toISOString().slice(0, 10);

/** The table as an Excel workbook: title, subtitle, header row, frozen panes, filters. */
export function xlsxBlob(source: ExportTable) {
  const table = markTable(source);
  const sheetName = xml(table.title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' ') || 'SurgiTrack');
  return zip([
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets>` +
        `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${sheetName.replace(/'/g, "''")}'!$A$4:$${column(table.headers.length - 1)}$${Math.max(4, 4 + table.rows.length + (table.sections?.length || 0))}</definedName></definedNames></workbook>`,
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    },
    {name: 'xl/styles.xml', content: STYLES},
    {name: 'xl/worksheets/sheet1.xml', content: sheetXml(table)},
  ]);
}

const save = (blob: Blob, title: string, extension: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${safeName(title)}_${today()}.${extension}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/** Downloads the table as an Excel workbook. */
export function downloadXlsx(table: ExportTable) {
  save(xlsxBlob(table), markTable(table).title, 'xlsx');
}

/**
 * Several tables in one .zip, an Excel workbook each (a Set's instruments per file, say), named by `files[].name`
 * (made safe for a file name, «.xlsx» added). `title` names the .zip.
 */
export async function downloadXlsxZip(title: string, files: Array<{name: string; table: ExportTable}>) {
  const used = new Set<string>();
  const entries = await Promise.all(
    files.map(async ({name, table}) => {
      let base = safeName(name) || 'SurgiTrack';
      for (let n = 2; used.has(base); n++) base = `${safeName(name)}_${n}`;
      used.add(base);
      return {name: `${base}.xlsx`, content: new Uint8Array(await xlsxBlob(table).arrayBuffer())};
    }),
  );
  save(new Blob(zipParts(entries) as BlobPart[], {type: 'application/zip'}), title, 'zip');
}

// Text that Excel or LibreOffice would read as a formula (= + - @, or a leading tab / carriage return).
const FORMULA_START = /^[=+\-@\t\r]/;
const csvCell = (value: string | number) => {
  // Numbers stay numbers (negative ones too); text that looks like a formula gets a leading ' so it opens as text.
  const raw = String(value ?? '');
  const text = typeof value !== 'number' && FORMULA_START.test(raw) ? `'${raw}` : raw;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
/**
 * The table as CSV for other programs: header row and data only, separated by ";" (what Excel in
 * Greek and most European settings expects), with a byte-order mark so Greek opens correctly.
 */
export function tableCsv(table: ExportTable) {
  const lines = [table.headers, ...table.rows, ...(table.totals ? [table.totals] : [])];
  return '\ufeff' + lines.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
/** Downloads the table as CSV. */
export function downloadCsv(table: ExportTable) {
  // CSV is data for other programs: the mark goes in the file name only.
  save(new Blob([tableCsv(table)], {type: 'text/csv;charset=utf-8'}), markTable(table).title, 'csv');
}

/** A printable report page (A4 landscape) of the table, for "Print / PDF". */
export function tableReportHtml(source: ExportTable, lang: string) {
  const table = markTable(source);
  return markPrintHtml(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${html(table.title)}</title>
<style>
@page { size: A4 landscape; margin: 11mm 10mm 13mm; @bottom-right { content: counter(page) " / " counter(pages); font: 7pt Arial, sans-serif; color: #667; } }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: Arial, Helvetica, sans-serif; color: #15232b; margin: 0; padding: 0; font-size: 8.5pt; }
/* The same head as every other print: the hospital, the title, when and by whom it was printed. */
.top { display: flex; justify-content: space-between; align-items: flex-end; gap: 6mm; padding-bottom: 3mm; border-bottom: .6mm solid #1d6b7a; margin-bottom: 4mm; }
.brand { font-size: 12pt; font-weight: 800; color: #1d6b7a; letter-spacing: .03em; }
h1 { margin: 1.5mm 0 0; font-size: 15pt; }
.top p { margin: 1mm 0 0; color: #5f707b; }
.when { text-align: right; color: #5f707b; font-size: 7.5pt; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
/* The totals once, after the last row (a table's foot would repeat on every page with a page's part of them). */
tfoot { display: table-row-group; }
th { font-size: 6.8pt; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; color: #4b5d68; text-align: left; padding: 1.8mm 1.6mm; background: #eef4f6; border-bottom: .35mm solid #9fb3bd; }
td { padding: 1.6mm; border-bottom: .2mm solid #dde4e8; vertical-align: top; }
tbody tr:nth-child(even) td { background: #f8fafb; }
tr { break-inside: avoid; page-break-inside: avoid; }
tr.band th { background: #eef4f6; color: #15232b; border-top: .5mm solid #1d6b7a; font-size: 8.5pt; text-transform: none; letter-spacing: 0; }
tfoot th.total { background: #eef4f6; color: #15232b; border-top: .5mm solid #1d6b7a; }
.footer { margin-top: 5mm; padding-top: 2mm; border-top: .2mm solid #d7e0e5; display: flex; justify-content: space-between; font-size: 7pt; color: #6a7a84; }
@media screen { html { background: #e9eef1; } body { max-width: 297mm; margin: 0 auto; padding: 11mm 10mm; background: #fff; min-height: 210mm; } }
</style></head><body>
<div class="top"><div><div class="brand">${html(printHospital())}</div><h1>${html(table.title)}</h1>${table.subtitle ? `<p>${html(table.subtitle)}</p>` : ''}</div>
<div class="when">${html(printedLine())}</div></div>
<table><thead><tr>${table.headers.map(h => `<th>${html(h)}</th>`).join('')}</tr></thead>
<tbody>${table.rows
    .map((row, r) => {
      const band = table.sections?.find(section => section.before === r);
      return (
        (band ? `<tr class="band"><th colspan="${table.headers.length}">${html(band.title)}</th></tr>` : '') +
        `<tr>${row.map(v => `<td>${html(v ?? '')}</td>`).join('')}</tr>`
      );
    })
    .join(
      '',
    )}</tbody>${table.totals ? `<tfoot><tr>${table.totals.map(v => `<th class="total">${html(v ?? '')}</th>`).join('')}</tr></tfoot>` : ''}</table>
<div class="footer"><span>SurgiTrack</span><span>${table.rows.length} ${lang === 'el' ? (table.rows.length === 1 ? 'εγγραφή' : 'εγγραφές') : table.rows.length === 1 ? 'record' : 'records'}</span></div>
</body></html>`);
}
