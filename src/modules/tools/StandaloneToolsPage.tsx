import {displayAssetName} from '../../core/demoNames';
import {ListEmpty} from '../../components/ui/EmptyState';
import {useBrowseList} from '../../core/browseList';
import {Fragment, useMemo, useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {ChevronDown, ChevronRight, Layers3, Plus} from 'lucide-react';
import {limitFilterOptions, matchesUsage, usageFilterOptions} from '../../core/usageFilter';
import {usesOnDay, type UsesOnDay} from '../../core/usageHistory';
import ListExport from '../../components/ui/ListExport';
import {toolsExportTable, toolsGroupedExportTable} from '../../core/assetExport';
import {isExhausted, remainingUses} from '../../core/usageStatus';
import {distinctValues, groupTools, toolKind} from '../../core/toolGroups';
import {useLibraries} from '../../core/LibraryStore';
import {kpiFilters} from '../../core/kpiFilters';
import {MoreRows} from '../../components/ui/ProgressiveList';
import {useProgressiveList} from '../../core/useProgressiveList';
import {SortTh} from '../../components/ui/SortHeader';
import {useTableSort} from '../../components/ui/useTableSort';
import {statusLabel} from '../../components/ui/statusLabel';
import {useSurgi} from '../../store/SurgiStore';
import StatusBadge from '../../components/ui/StatusBadge';
import AssetTypeIcon from '../../components/assets/AssetTypeIcon';
import AssetFilterBar from '../../components/assets/AssetFilterBar';
import AppButton from '../../components/ui/AppButton';
import ScrollableListPanel from '../../components/ui/ScrollableListPanel';
import PageHeader from '../../components/ui/PageHeader';
import QuickFilters from '../../components/ui/QuickFilters';
import {tr, trData} from '../../i18n';
import {useRememberedState} from '../../core/listMemory';
import ColorMarker from '../../components/assets/ColorMarker';
import {effectiveToolMarker} from '../../core/colorTapes';
import {STERILE_STATES, expiryStatus, formatExpiry, expiryFilterOptions, matchesExpiry} from '../../core/sterileExpiry';
import type {Tool} from '../../types/domain';

export default function StandaloneToolsPage() {
  const {tools, can, movements} = useSurgi();
  const onDay = (day?: string) => (day ? usesOnDay(tools, movements, day) : undefined);
  const navigate = useNavigate();
  const standalone = tools.filter(t => t.mode === 'STANDALONE');
  const [q, setQ] = useRememberedState('q', '');
  const [grouped, setGrouped] = useRememberedState('grouped', false);
  const [department, setDepartment] = useRememberedState('department', '');
  const [specialty, setSpecialty] = useRememberedState('specialty', '');
  const [manufacturer, setManufacturer] = useRememberedState('manufacturer', '');
  const [state, setState] = useRememberedState('state', '');
  const [limit, setLimit] = useRememberedState('limit', '');
  const [usage, setUsage] = useRememberedState('usage', '');
  const [expiry, setExpiry] = useRememberedState('expiry', '');
  const {systemSettings} = useLibraries();
  const values = (key: 'department' | 'specialty' | 'manufacturer' | 'state') =>
    [...new Set(standalone.map(t => String(t[key] || '')).filter(Boolean))].sort();
  const kpi = kpiFilters({
    q: [q, setQ],
    department: [department, setDepartment],
    specialty: [specialty, setSpecialty],
    manufacturer: [manufacturer, setManufacturer],
    state: [state, setState],
    limit: [limit, setLimit],
    usage: [usage, setUsage],
    expiry: [expiry, setExpiry],
  });
  // The usage filters judge the instrument as it is, or as it was on the day chosen for a download.
  const matchesList = (t: Tool, view: Tool = t) =>
    (!department || t.department === department) &&
    (!specialty || t.specialty === specialty) &&
    (!manufacturer || t.manufacturer === manufacturer) &&
    matchesUsage(limit, [view], systemSettings.usageWarningThreshold) &&
    matchesUsage(usage, [view], systemSettings.usageWarningThreshold) &&
    (!state || t.state === state) &&
    matchesExpiry(expiry, t) &&
    `${t.name} ${t.code} ${t.barcode} ${t.department || ''} ${t.manufacturer} ${t.specialty}`
      .toLowerCase()
      .includes(q.toLowerCase());
  const filtered = standalone.filter(t => matchesList(t));
  const listOn = (history?: UsesOnDay) =>
    history ? standalone.filter(t => matchesList(t, {...t, uses: history.byId.get(t.id)?.uses ?? t.uses})) : filtered;
  // The cards above the list count what the department, specialty, company, status and search leave, whichever usage
  // type is chosen (the usage cards are the shortcuts to that choice).
  const scope = standalone.filter(
    t =>
      (!department || t.department === department) &&
      (!specialty || t.specialty === specialty) &&
      (!manufacturer || t.manufacturer === manufacturer) &&
      (!state || t.state === state) &&
      `${t.name} ${t.code} ${t.barcode} ${t.department || ''} ${t.manufacturer} ${t.specialty}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const filterKey = [q, department, specialty, manufacturer, state, limit, usage, expiry, grouped].join('|');
  const groupKey = (t: Tool) => toolKind(t);
  const order = useTableSort(filtered, {
    name: t => t.name,
    barcode: t => t.barcode,
    specialty: t => trData(t.specialty),
    department: t => trData(t.department),
    uses: t => (t.maxUses ? t.uses : undefined),
    state: t => statusLabel(t.state),
    expiry: t =>
      t.sterileUntil && (STERILE_STATES as readonly string[]).includes(t.state) ? t.sterileUntil : undefined,
  });
  const groups = useMemo(() => groupTools(order.rows), [order.rows]);
  // Groups opened in place to show their pieces.
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  const toggleGroup = (key: string) =>
    setOpenGroups(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  useBrowseList('/tools', order.rows);
  const sortKey = `${filterKey}|${order.sort?.key}:${order.sort?.dir}`;
  const rows = useProgressiveList(order.rows, sortKey);
  const groupRows = useProgressiveList(groups, sortKey, 'shownGroups');
  // The expiry date while the instrument is sterile, coloured when it is near or past.
  const expiryOf = (t: Tool) =>
    t.sterileUntil && (STERILE_STATES as readonly string[]).includes(t.state)
      ? {until: t.sterileUntil, status: expiryStatus(t.sterileUntil, t.shelfLifeMonths)}
      : undefined;
  const expiryCell = (entry: ReturnType<typeof expiryOf>) =>
    entry ? (
      <span className={`sets-expiry ${entry.status.state.toLowerCase()}`}>{formatExpiry(entry.until)}</span>
    ) : (
      '—'
    );
  const pieceRow = (t: Tool, nested = false) => (
    <tr key={t.id} className={nested ? 'standalone-piece' : undefined}>
      <td>
        <div className="registry-asset-name">
          <AssetTypeIcon kind="TOOL" maxUses={t.maxUses} wearCheck={t.wearCheck} framed size={15} />
          <span>
            <Link className="row-title-link" to={`/tools/${t.id}`}>
              {displayAssetName(t.name)}
            </Link>
            <ColorMarker tapes={effectiveToolMarker(t)} size="sm" />
            <small className="row-sub">
              <span className="mono registry-row-barcode">{t.barcode}</span>
              {[t.manufacturer, t.code].filter(Boolean).map(part => ` · ${part}`)}
            </small>
          </span>
        </div>
      </td>
      <td>
        <Link className="mono strong-link" to={`/tools/${t.id}`}>
          {t.barcode}
        </Link>
      </td>
      <td>{trData(t.specialty) || '—'}</td>
      <td>
        {trData(t.department) || '—'}
        {t.specialty ? <small className="row-sub">{trData(t.specialty)}</small> : null}
      </td>
      <td className="cell-nowrap">
        {t.maxUses ? (
          <>
            <span className="uses-figures">
              <b>{t.uses}</b>
              <span className="muted"> / {t.maxUses}</span>
            </span>
            {isExhausted(t) && <span className="usage-exhausted-badge">{tr('Εξαντλημένο')}</span>}
          </>
        ) : t.wearCheck ? (
          <span title={tr('Χρήσεις με έλεγχο φθοράς')}>
            <b>{t.uses}</b> <span className="muted">{tr('χρήσεις')}</span>
          </span>
        ) : (
          <span className="muted">{tr('Χωρίς όριο')}</span>
        )}
        {t.state === 'SERVICE' && <span className="usage-service-badge">{tr('Σε βλάβη')}</span>}
      </td>
      <td>
        <StatusBadge value={t.state} />
      </td>
      <td data-label={tr('Λήξη')}>{expiryCell(expiryOf(t))}</td>
      <td>
        <Link className="icon-link" to={`/tools/${t.id}`} aria-label={tr('Άνοιγμα {0}', t.barcode)}>
          <ChevronRight size={17} />
        </Link>
      </td>
    </tr>
  );
  return (
    <div className="tools-list-workspace">
      <PageHeader
        eyebrow={tr('Μητρώο εξοπλισμού')}
        title={tr('Μεμονωμένα εργαλεία')}
        description={tr('Εργαλεία που χρησιμοποιούνται αυτόνομα σε τμήματα, εκτός Σετ.')}
        actions={
          can('asset.create') ? (
            <AppButton
              variant="primary"
              icon={<Plus size={17} />}
              onClick={() => navigate('/tools/new?for=standalone')}
            >
              {tr('Νέο Εργαλείο')}
            </AppButton>
          ) : undefined
        }
      />
      <QuickFilters
        items={[
          {label: tr('Όλα'), count: scope.length, ...kpi()},
          {
            label: tr('Με όριο χρήσεων'),
            count: scope.filter(t => t.maxUses).length,
            hint: tr('Εργαλεία που έχουν ορισμένο μέγιστο αριθμό αποστειρώσεων· τα υπόλοιπα δεν έχουν όριο.'),
            ...kpi({limit: 'LIMITED'}),
          },
          {
            label: tr('Αχρησιμοποίητα'),
            count: scope.filter(t => matchesUsage('NEW', [t], systemSettings.usageWarningThreshold)).length,
            hint: tr('Εργαλεία με όριο και καμία χρήση ακόμα: το υπόλοιπο είναι ο αρχικός αριθμός χρήσεων.'),
            ...kpi({usage: 'NEW'}),
          },
          {
            label: tr('Λίγες χρήσεις'),
            tone: 'warn' as const,
            count: scope.filter(t => matchesUsage('LOW', [t], systemSettings.usageWarningThreshold)).length,
            hint: tr('Εργαλεία που έχουν λίγες χρήσεις ακόμη, σύμφωνα με το όριο ειδοποίησης.'),
            ...kpi({usage: 'LOW'}),
          },
          {
            label: tr('Εξαντλημένα'),
            tone: 'bad' as const,
            count: scope.filter(t => matchesUsage('EXHAUSTED', [t], systemSettings.usageWarningThreshold)).length,
            hint: tr('Εργαλεία χωρίς καμία χρήση πια: έχουν τελειώσει και πρέπει να αποσυρθούν.'),
            ...kpi({usage: 'EXHAUSTED'}),
          },
        ]}
      />
      <AssetFilterBar
        query={q}
        onQueryChange={setQ}
        placeholder={tr('Ονομασία, κωδικός ή barcode…')}
        filters={[
          {
            key: 'department',
            value: department,
            placeholder: tr('Όλα τα τμήματα'),
            options: values('department').map(value => ({value, label: trData(value)})),
            onChange: setDepartment,
          },
          {
            key: 'specialty',
            value: specialty,
            placeholder: tr('Όλες οι ειδικότητες'),
            options: values('specialty').map(value => ({value, label: trData(value)})),
            onChange: setSpecialty,
          },
          {
            key: 'manufacturer',
            value: manufacturer,
            placeholder: tr('Όλες οι εταιρείες'),
            options: values('manufacturer').map(value => ({value, label: value})),
            onChange: setManufacturer,
          },
          {
            key: 'state',
            value: state,
            placeholder: tr('Όλες οι καταστάσεις'),
            options: values('state').map(value => ({value, label: statusLabel(value)})),
            onChange: setState,
          },
          {
            key: 'limit',
            value: limit,
            placeholder: tr('Με ή χωρίς όριο'),
            options: limitFilterOptions(),
            onChange: setLimit,
          },
          {
            key: 'usage',
            value: usage,
            placeholder: tr('Όλοι οι τύποι χρήσης'),
            options: usageFilterOptions(),
            onChange: setUsage,
          },
          {
            key: 'expiry',
            value: expiry,
            placeholder: tr('Κάθε λήξη'),
            options: expiryFilterOptions(tr),
            onChange: setExpiry,
          },
        ]}
        extra={
          <>
            <button
              type="button"
              className={`asset-filter-toggle ${grouped ? 'has-active' : ''}`}
              onClick={() => setGrouped(v => !v)}
              aria-pressed={grouped}
              title={tr('Ομαδοποίηση ίδιων εργαλείων')}
            >
              <Layers3 size={15} />
              <span>{tr('Ομαδοποίηση')}</span>
            </button>
            <ListExport
              table={day => {
                const history = onDay(day);
                return toolsExportTable(listOn(history), tr('Μεμονωμένα εργαλεία σε χρήση'), history);
              }}
              pickDay
              grouped={day => {
                const history = onDay(day);
                return toolsGroupedExportTable(
                  listOn(history),
                  tr('Μεμονωμένα εργαλεία σε χρήση'),
                  systemSettings.usageWarningThreshold,
                  history,
                );
              }}
              disabled={filtered.length === 0}
            />
          </>
        }
      />
      <ScrollableListPanel ariaLabel={tr('Μεμονωμένα εργαλεία σε χρήση')}>
        {filtered.length === 0 ? (
          <ListEmpty
            total={standalone.length}
            none={{
              title: tr('Δεν υπάρχουν μεμονωμένα εργαλεία σε χρήση'),
              description: tr('Τα εργαλεία που δίνονται σε τμήμα χωρίς Σετ εμφανίζονται εδώ.'),
            }}
            onClear={() => {
              setQ('');
              setDepartment('');
              setSpecialty('');
              setManufacturer('');
              setState('');
              setLimit('');
              setUsage('');
            }}
          />
        ) : (
          <table className="asset-registry-table registry-fixed sets-registry sets-main standalone-registry">
            <thead>
              <tr>
                <SortTh label={tr('Ονομασία')} sortKey="name" sort={order.sort} onSort={order.toggle} />
                <SortTh label="Barcode" sortKey="barcode" sort={order.sort} onSort={order.toggle} />
                <SortTh label={tr('Ειδικότητα')} sortKey="specialty" sort={order.sort} onSort={order.toggle} />
                <SortTh label={tr('Τμήμα')} sortKey="department" sort={order.sort} onSort={order.toggle} />
                <SortTh
                  className="col-uses"
                  label={tr('Χρήσεις')}
                  sortKey="uses"
                  sort={order.sort}
                  onSort={order.toggle}
                />
                <SortTh label={tr('Κατάσταση')} sortKey="state" sort={order.sort} onSort={order.toggle} />
                <SortTh label={tr('Λήξη')} sortKey="expiry" sort={order.sort} onSort={order.toggle} />
                <th>
                  <span className="visually-hidden">{tr('Άνοιγμα')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {grouped
                ? groupRows.visible.map(g => {
                    const t = g[0];
                    const key = groupKey(t);
                    const open = openGroups.has(key);
                    const departments = [...new Set(g.map(x => x.department).filter(Boolean))] as string[];
                    const states = [...new Set(g.map(x => x.state))];
                    const used = g.map(x => x.uses);
                    const sameLimit = t.maxUses && g.every(x => x.maxUses === t.maxUses);
                    const earliest = g
                      .map(expiryOf)
                      .filter((x): x is NonNullable<ReturnType<typeof expiryOf>> => !!x)
                      .sort((a, b) => a.until.localeCompare(b.until))[0];
                    return (
                      <Fragment key={key}>
                        <tr className={open ? 'standalone-group open' : 'standalone-group'}>
                          <td>
                            <div className="registry-asset-name">
                              <AssetTypeIcon kind="TOOL" maxUses={t.maxUses} wearCheck={t.wearCheck} framed size={15} />
                              <span>
                                <button type="button" className="row-title-link" onClick={() => toggleGroup(key)}>
                                  {displayAssetName(t.name)}
                                </button>
                                <small className="row-sub">
                                  {[
                                    tr('{0} τεμ.', g.length),
                                    distinctValues(g, x => x.manufacturer).join(', '),
                                    distinctValues(g, x => x.code).length > 1
                                      ? tr('{0} κωδικοί', distinctValues(g, x => x.code).length)
                                      : t.code,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </small>
                              </span>
                            </div>
                          </td>
                          <td />
                          <td>{trData(t.specialty) || '—'}</td>
                          <td title={departments.map(d => trData(d)).join(', ')}>
                            {departments.length === 1 ? trData(departments[0]) : tr('{0} τμήματα', departments.length)}
                            {t.specialty ? <small className="row-sub">{trData(t.specialty)}</small> : null}
                          </td>
                          <td>
                            {sameLimit ? (
                              <>
                                <b>
                                  {Math.min(...used) === Math.max(...used)
                                    ? used[0]
                                    : `${Math.min(...used)}–${Math.max(...used)}`}
                                </b>
                                <span className="muted"> / {t.maxUses}</span>
                                <small className="row-sub">
                                  {tr(
                                    'Υπόλοιπο σύνολο: {0}',
                                    g.reduce((total, x) => total + remainingUses(x), 0),
                                  )}
                                </small>
                              </>
                            ) : t.maxUses ? (
                              '—'
                            ) : (
                              <span className="muted">{tr('Χωρίς όριο')}</span>
                            )}
                          </td>
                          <td>
                            {states.length === 1 ? (
                              <StatusBadge value={states[0]} />
                            ) : (
                              <small className="standalone-states">
                                {states
                                  .map(st => `${g.filter(x => x.state === st).length} ${statusLabel(st)}`)
                                  .join(' · ')}
                              </small>
                            )}
                          </td>
                          <td data-label={tr('Λήξη')}>{expiryCell(earliest)}</td>
                          <td>
                            <button
                              type="button"
                              className="icon-link"
                              onClick={() => toggleGroup(key)}
                              aria-expanded={open}
                              aria-label={open ? tr('Απόκρυψη τεμαχίων') : tr('Εμφάνιση τεμαχίων')}
                            >
                              {open ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                            </button>
                          </td>
                        </tr>
                        {open && g.map(x => pieceRow(x, true))}
                      </Fragment>
                    );
                  })
                : rows.visible.map(t => pieceRow(t))}
              {(grouped ? groupRows.hasMore : rows.hasMore) && (
                <MoreRows colSpan={1} onVisible={grouped ? groupRows.showMore : rows.showMore} />
              )}
            </tbody>
          </table>
        )}
      </ScrollableListPanel>
    </div>
  );
}
