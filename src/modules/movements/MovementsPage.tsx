import {displayAssetName} from '../../core/demoNames';
import SortHeader from '../../components/ui/SortHeader';
import {useTableSort} from '../../components/ui/useTableSort';
import {useMemo, useState} from 'react';
import {ChevronRight, Eraser, ExternalLink, Route, ShieldCheck, Trash2, UserRound, X} from 'lucide-react';
import {Link} from 'react-router-dom';
import {supabase} from '../../lib/supabase';
import {actingAsPlatformOwner, getRealIdentity} from '../../data/cloud/identity';
import {getCloudOrganizationId} from '../../data/cloud/appRecords';
import {getRuntimeDataMode} from '../../config/dataMode';
import {managedHospitalId} from '../../data/cloud/accessRequests';
import {useSurgi} from '../../store/SurgiStore';
import {accountDiffers, useAccountNames} from './useAccountNames';
import HistoryWindowNote from '../../components/ui/HistoryWindowNote';
import type {Movement} from '../../types/domain';
import {getI18nLang, tr, trc, trData} from '../../i18n';
import {MoreRows} from '../../components/ui/ProgressiveList';
import {useProgressiveList} from '../../core/useProgressiveList';
import {useRememberedState} from '../../core/listMemory';
import AssetFilterBar from '../../components/assets/AssetFilterBar';
import PrintPreviewModal from '../../components/assets/PrintPreviewModal';
import {tableReportHtml, type ExportTable} from '../../core/exportTable';
import DownloadMenu from '../../components/ui/DownloadMenu';
import LedgerAsset from './LedgerAsset';
import InfoList from '../traceability/InfoList';
import {askConfirm} from '../../components/ui/confirmService';
import {useUndoneMovements} from '../../components/assets/useUndoneMovements';
import {parseDisplayDate} from '../../core/displayDate';
import {MOVEMENT_KINDS, movementKindOf, movementText} from '../../core/movementText';
import {useLibraries} from '../../core/LibraryStore';

function dateKey(value: string) {
  const match = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : '';
}
function assetParts(value: string) {
  const [barcode, ...rest] = value.split(' · ');
  return {barcode, name: rest.join(' · ') || value};
}

/** The hospital's movements; `embedded` in Traceability («Όλες οι κινήσεις»), which gives the page its title. */
export default function MovementsPage({embedded = false}: {embedded?: boolean}) {
  const {movements, sets, tools, role, currentUser, forgetMovements} = useSurgi();
  const undone = useUndoneMovements();
  // Only the platform owner can clean chosen entries out of the history: in a hospital, or in Demo.
  const demo = getRuntimeDataMode() === 'DEMO';
  const owner = demo ? !!getRealIdentity()?.platform : actingAsPlatformOwner();
  const ownerHospital = owner ? (demo ? getCloudOrganizationId() : managedHospitalId()) : undefined;
  const canClean = owner && (demo || !!ownerHospital);
  // The account the database recorded on each entry (Demo has no accounts: the written name stands in).
  const accountNames = useAccountNames(demo ? undefined : getCloudOrganizationId());
  const accountOf = (m: Movement) =>
    demo ? m.by : m.accountId ? accountNames.get(m.accountId) || tr('Λογαριασμός υποστήριξης SurgiTrack') : undefined;
  const [cleaning, setCleaning] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [cleanError, setCleanError] = useState('');
  const departmentBarcodes = useMemo(
    () =>
      new Set([
        ...sets.filter(item => item.department === currentUser.department).map(item => item.barcode),
        ...tools.filter(item => item.department === currentUser.department).map(item => item.barcode),
      ]),
    [sets, tools, currentUser.department],
  );
  const scopedMovements = useMemo(
    () =>
      role === 'DEPARTMENT'
        ? movements.filter(movement => {
            const barcode = assetParts(movement.asset).barcode;
            return (
              departmentBarcodes.has(barcode) ||
              movement.from === currentUser.department ||
              movement.to === currentUser.department
            );
          })
        : movements,
    [movements, role, currentUser.department, departmentBarcodes],
  );
  const [q, setQ] = useRememberedState('q', '');
  const [from, setFrom] = useRememberedState('from', '');
  const [to, setTo] = useRememberedState('to', '');
  const [status, setStatus] = useRememberedState('status', '');
  const [kind, setKind] = useRememberedState('kind', '');
  const [dateFrom, setDateFrom] = useRememberedState('dateFrom', '');
  const [dateTo, setDateTo] = useRememberedState('dateTo', '');
  const [report, setReport] = useState<string | null>(null);
  const [selected, setSelected] = useState<Movement | null>(null);
  const values = (key: 'from' | 'to') => [...new Set(scopedMovements.map(m => m[key]).filter(Boolean))].sort();
  const filtered = useMemo(
    () =>
      scopedMovements.filter(m => {
        const d = dateKey(m.at);
        const hay = `${m.asset} ${m.from} ${m.to} ${m.status} ${m.by} ${m.patientCode || ''}`.toLowerCase();
        return (
          (!from || m.from === from) &&
          (!to || m.to === to) &&
          (!status || !MOVEMENT_KINDS.some(k => k.key === status) || movementKindOf(m.status) === status) &&
          (!kind || m.assetKind === kind) &&
          (!dateFrom || !d || d >= dateFrom) &&
          (!dateTo || !d || d <= dateTo) &&
          hay.includes(q.toLowerCase())
        );
      }),
    [scopedMovements, q, from, to, status, kind, dateFrom, dateTo],
  );
  // «Από / Προς» list the hospital's departments only (a movement also names stages, Sets and states there).
  const {departments} = useLibraries();
  const departmentNames = useMemo(() => new Set(departments.map(d => d.el)), [departments]);
  const valuesOf = (key: 'from' | 'to') =>
    values(key)
      .filter(v => departmentNames.has(v))
      .map(v => ({value: v, label: trData(v)}));
  // The kinds of movement in the list, in the order of the cycle.
  const kindOptions = useMemo(() => {
    const present = new Set(scopedMovements.map(m => movementKindOf(m.status)));
    return MOVEMENT_KINDS.filter(k => present.has(k.key)).map(k => ({value: k.key, label: trc('stage', k.label)}));
  }, [scopedMovements]);
  // What the export contains: the filtered list, with the filters in use written under the title.
  const exportTable = (): ExportTable => {
    const used = [
      q && `${tr('Αναζήτηση')}: ${q}`,
      kind && (kind === 'SET' ? tr('Σετ') : tr('Εργαλεία')),
      from && `${tr('Από')}: ${trData(from)}`,
      to && `${tr('Προς')}: ${trData(to)}`,
      status && trc('stage', MOVEMENT_KINDS.find(k => k.key === status)?.label || ''),
      dateFrom && `${tr('Από')} ${dateFrom}`,
      dateTo && `${tr('Έως')} ${dateTo}`,
    ].filter(Boolean);
    return {
      title: tr('Ιστορικό κινήσεων'),
      subtitle: `${filtered.length} ${filtered.length === 1 ? tr('εγγραφή') : tr('εγγραφές')}${
        used.length ? ` · ${used.join(' · ')}` : ''
      }`,
      headers: [
        'Ημερομηνία / ώρα',
        'Barcode',
        'Σετ / Εργαλείο',
        'Τύπος',
        'Από',
        'Προς',
        'Ενέργεια',
        'Χρήστης',
        'Κωδικός ασθενούς',
      ].map(h => tr(h)),
      rows: filtered.map(m => {
        const asset = assetParts(m.asset);
        return [
          m.at,
          asset.barcode,
          asset.name !== asset.barcode ? displayAssetName(asset.name) : '',
          m.assetKind === 'SET' ? tr('Σετ') : tr('Εργαλείο'),
          trData(m.from),
          trData(m.to),
          movementText(m.status),
          trData(m.by),
          m.patientCode || '',
        ];
      }),
    };
  };
  const order = useTableSort(filtered, {
    at: m => parseDisplayDate(m.at)?.getTime(),
    asset: m => assetParts(m.asset).barcode,
    route: m => trData(m.from),
    action: m => movementText(m.status),
    by: m => trData(m.by),
  });
  const rows = useProgressiveList(
    order.rows,
    [q, from, to, status, kind, dateFrom, dateTo, order.sort?.key, order.sort?.dir].join('|'),
  );
  const togglePick = (id: string) =>
    setPicked(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const stopCleaning = () => {
    setCleaning(false);
    setPicked(new Set());
    setCleanError('');
  };
  const deletePicked = async () => {
    if (!canClean || !picked.size) return;
    const sure = await askConfirm({
      title: tr('Οριστική διαγραφή από το ιστορικό'),
      message: tr(
        'Οριστική διαγραφή {0} εγγραφών από το ιστορικό; Ο καθαρισμός θα καταγραφεί ως νέα εγγραφή.',
        picked.size,
      ),
      confirmLabel: tr('Οριστική διαγραφή'),
      danger: true,
    });
    if (sure === false) return;
    setBusy(true);
    setCleanError('');
    const ids = [...picked];
    // In a hospital (or the Demo stored in the cloud) the server deletes them; a local Demo only forgets them.
    const {error} = ownerHospital
      ? await supabase.rpc('platform_delete_movements', {p_org: ownerHospital, p_ids: ids})
      : {error: null};
    setBusy(false);
    if (error) {
      setCleanError(tr('Η διαγραφή δεν ολοκληρώθηκε: {0}', error.message));
      return;
    }
    forgetMovements(ids);
    stopCleaning();
  };
  return (
    <div className={embedded ? 'movements-workspace embedded' : 'movements-workspace'}>
      {!embedded && (
        <div className="page-head movements-head">
          <div>
            {!embedded && <h1>{tr('Ιστορικό')}</h1>}
            <p>
              {role === 'DEPARTMENT'
                ? tr('Ιστορικό ιχνηλασιμότητας του τμήματος {0}.', trData(currentUser.department))
                : tr('Αμετάβλητο ιστορικό παραδόσεων, παραλαβών, ελέγχων και μετακινήσεων.')}
            </p>
          </div>
          <div className="movements-actions">
            {canClean && !cleaning && (
              <button onClick={() => setCleaning(true)} title={tr('Μόνο για τον διαχειριστή πλατφόρμας')}>
                <Eraser size={16} /> {tr('Εκκαθάριση ιστορικού')}
              </button>
            )}
            <DownloadMenu
              table={exportTable}
              onPrint={() => setReport(tableReportHtml(exportTable(), getI18nLang()))}
            />
          </div>
        </div>
      )}
      <AssetFilterBar
        className="movement-filter-bar"
        query={q}
        onQueryChange={setQ}
        placeholder={tr('Barcode, Σετ/εργαλείο, χρήστης ή κωδικός ασθενούς…')}
        filters={[
          {
            key: 'kind',
            value: kind,
            placeholder: tr('Σετ & εργαλεία'),
            options: [
              {value: 'SET', label: tr('Σετ')},
              {value: 'TOOL', label: tr('Εργαλεία')},
            ],
            onChange: setKind,
          },
          {
            key: 'from',
            value: from,
            placeholder: tr('Από όλα τα τμήματα'),
            options: valuesOf('from'),
            onChange: setFrom,
          },
          {key: 'to', value: to, placeholder: tr('Προς όλα τα τμήματα'), options: valuesOf('to'), onChange: setTo},
          {
            key: 'status',
            value: status,
            placeholder: tr('Όλες οι κινήσεις'),
            options: kindOptions,
            onChange: setStatus,
          },
          {
            key: 'dateFrom',
            type: 'date',
            value: dateFrom,
            placeholder: tr('Από ημερομηνία'),
            options: [],
            onChange: setDateFrom,
          },
          {
            key: 'dateTo',
            type: 'date',
            value: dateTo,
            placeholder: tr('Έως ημερομηνία'),
            options: [],
            onChange: setDateTo,
          },
        ]}
        // Inside Traceability the page has no header row of its own: its actions sit on the search line.
        extra={
          embedded ? (
            <>
              {canClean && !cleaning && (
                <button
                  type="button"
                  className="asset-filter-toggle"
                  onClick={() => setCleaning(true)}
                  title={tr('Μόνο για τον διαχειριστή πλατφόρμας')}
                >
                  <Eraser size={15} /> <span>{tr('Εκκαθάριση ιστορικού')}</span>
                </button>
              )}
              <DownloadMenu
                table={exportTable}
                onPrint={() => setReport(tableReportHtml(exportTable(), getI18nLang()))}
              />
            </>
          ) : undefined
        }
      />
      {cleaning && (
        <div className="movement-clean-bar" role="region" aria-label={tr('Εκκαθάριση ιστορικού')}>
          <Eraser size={18} />
          <span>
            <strong>{tr('Εκκαθάριση ιστορικού')}</strong>
            <small>{tr('Επιλέξτε τις εγγραφές που θα διαγραφούν οριστικά · {0} επιλεγμένες', picked.size)}</small>
          </span>
          <button type="button" onClick={() => setPicked(new Set(filtered.map(m => m.id)))}>
            {tr('Επιλογή όλων των εμφανιζόμενων ({0})', filtered.length)}
          </button>
          {picked.size > 0 && (
            <button type="button" onClick={() => setPicked(new Set())}>
              {tr('Αποεπιλογή')}
            </button>
          )}
          <button type="button" onClick={stopCleaning}>
            {tr('Ακύρωση')}
          </button>
          <button type="button" className="danger" disabled={!picked.size || busy} onClick={deletePicked}>
            <Trash2 size={15} /> {tr('Διαγραφή επιλεγμένων')}
          </button>
          {cleanError && <p className="movement-clean-error">{cleanError}</p>}
        </div>
      )}
      <HistoryWindowNote />
      <div className={`movement-ledger ${cleaning ? 'cleaning' : ''}`}>
        <div className="ledger-head">
          <div>
            <span>
              {filtered.length} {filtered.length === 1 ? tr('εγγραφή') : tr('εγγραφές')}
            </span>
          </div>
          <small title={tr('Αμετάβλητο ιστορικό παραδόσεων, παραλαβών, ελέγχων και μετακινήσεων.')}>
            <ShieldCheck size={14} /> {tr('Οι εγγραφές δεν αλλάζουν')}
          </small>
        </div>
        <div className="ledger-columns">
          <span>
            <SortHeader label={tr('Ημερομηνία / ώρα')} sortKey="at" sort={order.sort} onSort={order.toggle} />
          </span>
          <span>
            <SortHeader label={tr('Σετ / Εργαλείο')} sortKey="asset" sort={order.sort} onSort={order.toggle} />
          </span>
          <span>
            <SortHeader label={tr('Διαδρομή')} sortKey="route" sort={order.sort} onSort={order.toggle} />
          </span>
          <span>
            <SortHeader label={tr('Ενέργεια')} sortKey="action" sort={order.sort} onSort={order.toggle} />
          </span>
          <span>
            <SortHeader label={tr('Χρήστης')} sortKey="by" sort={order.sort} onSort={order.toggle} />
          </span>
          <span></span>
        </div>
        <div className="ledger-scroll">
          {filtered.length ? (
            rows.visible.map(m => {
              const asset = assetParts(m.asset);
              return (
                <button
                  className={`ledger-row ${picked.has(m.id) ? 'picked' : ''}`}
                  key={m.id}
                  onClick={() => (cleaning ? togglePick(m.id) : setSelected(m))}
                  aria-pressed={cleaning ? picked.has(m.id) : undefined}
                >
                  <span className="ledger-date">
                    {cleaning && (
                      <input type="checkbox" checked={picked.has(m.id)} readOnly tabIndex={-1} aria-hidden="true" />
                    )}
                    <b>{m.at}</b>
                  </span>
                  <LedgerAsset kind={m.assetKind} barcode={asset.barcode} name={asset.name} />
                  <span className="ledger-route" title={`${trData(m.from)} → ${trData(m.to)}`}>
                    <i>{trData(m.from)}</i>
                    <ChevronRight size={15} />
                    <i>{trData(m.to)}</i>
                  </span>
                  <span>
                    <span className="ledger-action" title={movementText(m.status)}>
                      {movementText(m.status)}
                    </span>
                    {undone.has(m.id) && <span className="undone-badge">{tr('Αναιρέθηκε')}</span>}
                  </span>
                  <span className="ledger-user">
                    <UserRound size={15} />
                    <span>
                      <b title={trData(m.by)}>{trData(m.by)}</b>
                      {accountDiffers(m.by, accountOf(m)) && (
                        <small className="ledger-account-differs">{tr('Λογαριασμός: {0}', accountOf(m) || '')}</small>
                      )}
                      {m.patientCode && <small>{tr('Ασθενής {0}', m.patientCode)}</small>}
                    </span>
                  </span>
                  <ChevronRight className="ledger-open" size={18} />
                </button>
              );
            })
          ) : (
            <div className="ledger-empty">
              <Route size={28} />
              <strong>{tr('Δεν βρέθηκαν κινήσεις')}</strong>
              <span>{tr('Αλλάξτε ή καθαρίστε τα φίλτρα αναζήτησης.')}</span>
            </div>
          )}
          {rows.hasMore && <MoreRows onVisible={rows.showMore} />}
        </div>
      </div>
      {selected && (
        <div
          className="movement-modal-backdrop"
          onMouseDown={e => {
            if (e.currentTarget === e.target) setSelected(null);
          }}
        >
          <div className="movement-detail" role="dialog" aria-modal="true">
            <div className="movement-detail-head">
              <div>
                <small>
                  <span className="mono">{assetParts(selected.asset).barcode}</span> ·{' '}
                  {selected.assetKind === 'SET' ? tr('Σετ') : tr('Εργαλείο')}
                </small>
                <h2>{displayAssetName(assetParts(selected.asset).name || selected.asset)}</h2>
              </div>
              <button onClick={() => setSelected(null)} aria-label={tr('Κλείσιμο')}>
                <X />
              </button>
            </div>
            {/* What was done, then its details: who and where are said once, below, not again in the text. */}
            {(() => {
              const [action, ...details] = movementText(selected.status).split(' · ');
              const said = [trData(selected.by), trData(selected.to), trData(selected.from)]
                .filter(Boolean)
                .map(x => x!.toLowerCase());
              const rest = details.filter(d => !said.some(x => d.toLowerCase().endsWith(` ${x}`)));
              return (
                <div className="movement-detail-action">
                  <span>{tr('Ενέργεια')}</span>
                  <strong>{action}</strong>
                  {rest.length > 0 && <small>{rest.join(' · ')}</small>}
                </div>
              );
            })()}
            <InfoList
              label={tr('Λεπτομέρειες κίνησης')}
              rows={[
                {label: tr('Ημερομηνία & ώρα'), value: <b>{selected.at}</b>},
                {label: tr('Από'), value: <b>{trData(selected.from) || '—'}</b>},
                {label: tr('Προς'), value: <b>{trData(selected.to) || '—'}</b>},
                {
                  label: tr('Καταχώριση από'),
                  value: (
                    <>
                      <b>{trData(selected.by)}</b>
                      {/* The signed-in account only matters when it is not the person named on the entry. */}
                      {accountDiffers(selected.by, accountOf(selected)) && (
                        <small className="movement-account-differs">
                          {tr('Λογαριασμός: {0}', accountOf(selected) || '')}
                        </small>
                      )}
                    </>
                  ),
                },
                ...(selected.patientCode
                  ? [{label: tr('Κωδικός ασθενούς'), value: <b>{selected.patientCode}</b>}]
                  : []),
              ]}
            />
            {(() => {
              const code = assetParts(selected.asset).barcode;
              const set = sets.find(x => x.barcode === code);
              const tool = set ? undefined : tools.find(x => x.barcode === code);
              return (
                <div className="movement-detail-links">
                  {(set || tool) && (
                    <Link className="app-button" to={set ? `/sets/${set.id}` : `/tools/${tool!.id}`}>
                      <ExternalLink size={15} /> {tr('Άνοιγμα καρτέλας')}
                    </Link>
                  )}
                  <Link className="app-button" to={`/traceability?q=${encodeURIComponent(code)}`}>
                    <Route size={15} /> {tr('Ιχνηλάτηση')}
                  </Link>
                </div>
              );
            })()}
            <div className="movement-detail-foot">
              <ShieldCheck size={17} />
              <span>{tr('Η εγγραφή είναι μόνο για ανάγνωση: οι κινήσεις δεν αλλάζουν ούτε σβήνονται.')}</span>
            </div>
          </div>
        </div>
      )}
      {report && <PrintPreviewModal title={tr('Ιστορικό κινήσεων')} html={report} onClose={() => setReport(null)} />}
    </div>
  );
}
