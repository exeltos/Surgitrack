import {ListEmpty} from '../../components/ui/EmptyState';
import {useHasModule} from '../../data/cloud/modulesContext';
import {useBrowseList} from '../../core/browseList';
import {Plus, ChevronRight, Boxes, Gauge} from 'lucide-react';
import {useMemo} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {limitFilterOptions, matchesUsage, usageFilterOptions} from '../../core/usageFilter';
import type {Tool} from '../../types/domain';
import {usesOnDay, type UsesOnDay} from '../../core/usageHistory';
import ListExport from '../../components/ui/ListExport';
import {toolsExportTable, toolsGroupedExportTable} from '../../core/assetExport';
import {isExhausted} from '../../core/usageStatus';
import {useLibraries} from '../../core/LibraryStore';
import {MoreRows} from '../../components/ui/ProgressiveList';
import {useProgressiveList} from '../../core/useProgressiveList';
import {SortTh} from '../../components/ui/SortHeader';
import {useTableSort} from '../../components/ui/useTableSort';
import {statusLabel} from '../../components/ui/statusLabel';
import {useSurgi} from '../../store/SurgiStore';
import StockMinimums from './StockMinimums';
import {belowMinimum, minimumRows} from '../../core/stockMinimums';
import AssetFilterBar from '../../components/assets/AssetFilterBar';
import AppButton from '../../components/ui/AppButton';
import StatusBadge from '../../components/ui/StatusBadge';
import ScrollableListPanel from '../../components/ui/ScrollableListPanel';
import PageHeader from '../../components/ui/PageHeader';
import QuickFilters from '../../components/ui/QuickFilters';
import {kpiFilters} from '../../core/kpiFilters';
import {tr, trData} from '../../i18n';
import {useRememberedState} from '../../core/listMemory';
import ColorMarker from '../../components/assets/ColorMarker';
import AssetTypeIcon from '../../components/assets/AssetTypeIcon';
import {effectiveToolMarker} from '../../core/colorTapes';

export default function StockPage() {
  const {tools, retiredTools, can, purchaseOrders, movements} = useSurgi();
  const onDay = (day?: string) => (day ? usesOnDay(tools, movements, day) : undefined);
  const [params, setParams] = useSearchParams();
  // Minimum stock is a module the platform owner gives a hospital: without it there is only the list.
  const withMinimums = useHasModule('STOCK_MINIMUMS');
  const view = withMinimums && params.get('view') === 'minimums' ? 'MIN' : 'LIST';
  const navigate = useNavigate();
  const stock = tools.filter(t => t.mode === 'STOCK');
  const [q, setQ] = useRememberedState('q', '');
  const [specialty, setSpecialty] = useRememberedState('specialty', '');
  const [manufacturer, setManufacturer] = useRememberedState('manufacturer', '');
  const [state, setState] = useRememberedState('state', '');
  const [limit, setLimit] = useRememberedState('limit', '');
  const [usage, setUsage] = useRememberedState('usage', '');
  const {systemSettings} = useLibraries();
  const lowCount = useMemo(
    () => belowMinimum(minimumRows([...tools, ...retiredTools], purchaseOrders, systemSettings.stockMinimums)).length,
    [tools, retiredTools, purchaseOrders, systemSettings.stockMinimums],
  );
  const values = (key: 'specialty' | 'manufacturer' | 'state') =>
    [...new Set(stock.map(t => String(t[key] || '')).filter(Boolean))].sort();
  // The usage filters judge the instrument as it is, or as it was on the day chosen for a download.
  const matchesList = (t: Tool, view: Tool = t) =>
    (!specialty || t.specialty === specialty) &&
    (!manufacturer || t.manufacturer === manufacturer) &&
    matchesUsage(limit, [view], systemSettings.usageWarningThreshold) &&
    matchesUsage(usage, [view], systemSettings.usageWarningThreshold) &&
    (!state || t.state === state) &&
    `${t.name} ${t.code} ${t.barcode} ${t.serialNumber || ''} ${t.manufacturer} ${t.specialty}`
      .toLowerCase()
      .includes(q.toLowerCase());
  const filtered = stock.filter(t => matchesList(t));
  const listOn = (history?: UsesOnDay) =>
    history ? stock.filter(t => matchesList(t, {...t, uses: history.byId.get(t.id)?.uses ?? t.uses})) : filtered;
  const order = useTableSort(filtered, {
    name: t => t.name,
    barcode: t => t.barcode,
    specialty: t => trData(t.specialty),
    manufacturer: t => t.manufacturer,
    uses: t => (t.maxUses ? t.uses : undefined),
    state: t => statusLabel(t.state),
  });
  useBrowseList('/tools', order.rows);
  const rows = useProgressiveList(
    order.rows,
    [q, specialty, manufacturer, state, limit, usage, order.sort?.key, order.sort?.dir].join('|'),
  );
  // The quick filters next to the search: each one sets exactly its filters.
  const kpi = kpiFilters({
    q: [q, setQ],
    specialty: [specialty, setSpecialty],
    manufacturer: [manufacturer, setManufacturer],
    state: [state, setState],
    limit: [limit, setLimit],
    usage: [usage, setUsage],
  });
  return (
    <div className="tools-list-workspace">
      <PageHeader
        eyebrow={tr('Μητρώο εξοπλισμού')}
        title={tr('Απόθεμα εργαλείων')}
        description={tr('Διαθέσιμα φυσικά εργαλεία για αντικατάσταση, σύνθεση Σετ ή αυτόνομη διάθεση.')}
        actions={
          <div className="actions asset-page-actions">
            {can('asset.create') && (
              <AppButton variant="primary" icon={<Plus size={16} />} onClick={() => navigate('/tools/new')}>
                {tr('Νέο Εργαλείο')}
              </AppButton>
            )}
          </div>
        }
      />
      {withMinimums && (
        <div className="name-check-tabs stock-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={view === 'LIST'}
            className={view === 'LIST' ? 'active' : ''}
            onClick={() => setParams({})}
          >
            <Boxes size={16} /> {tr('Εργαλεία Αποθέματος')} <b>{stock.length}</b>
          </button>
          <button
            role="tab"
            aria-selected={view === 'MIN'}
            className={view === 'MIN' ? 'active' : ''}
            onClick={() => setParams({view: 'minimums'})}
          >
            <Gauge size={16} /> {tr('Ελάχιστα αποθέματα')} {lowCount > 0 && <b className="warn">{lowCount}</b>}
          </button>
        </div>
      )}
      {view === 'MIN' ? (
        <StockMinimums />
      ) : (
        <>
          <QuickFilters
            items={[
              {label: tr('Όλα'), count: stock.length, ...kpi()},
              {
                label: tr('Με όριο χρήσεων'),
                count: stock.filter(t => !!t.maxUses).length,
                ...kpi({limit: 'LIMITED'}),
              },
              {
                label: tr('Χωρίς όριο'),
                count: stock.filter(t => !t.maxUses).length,
                ...kpi({limit: 'UNLIMITED'}),
              },
            ]}
          />
          <AssetFilterBar
            query={q}
            onQueryChange={setQ}
            placeholder={tr('Ονομασία, κωδικός, barcode ή σειριακός αριθμός…')}
            filters={[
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
            ]}
            extra={
              <>
                <ListExport
                  table={day => {
                    const history = onDay(day);
                    return toolsExportTable(listOn(history), tr('Απόθεμα εργαλείων'), history);
                  }}
                  pickDay
                  grouped={day => {
                    const history = onDay(day);
                    return toolsGroupedExportTable(
                      listOn(history),
                      tr('Απόθεμα εργαλείων'),
                      systemSettings.usageWarningThreshold,
                      history,
                    );
                  }}
                  disabled={filtered.length === 0}
                />
              </>
            }
          />
          <ScrollableListPanel ariaLabel={tr('Απόθεμα εργαλείων')}>
            {filtered.length === 0 ? (
              <ListEmpty
                total={stock.length}
                none={{
                  title: tr('Το Απόθεμα είναι άδειο'),
                  description: tr('Τα εργαλεία που δεν ανήκουν σε Σετ ή τμήμα εμφανίζονται εδώ.'),
                  actions: can('asset.create') ? (
                    <AppButton variant="primary" icon={<Plus size={16} />} onClick={() => navigate('/tools/new')}>
                      {tr('Νέο Εργαλείο')}
                    </AppButton>
                  ) : undefined,
                }}
                onClear={() => {
                  setQ('');
                  setSpecialty('');
                  setManufacturer('');
                  setState('');
                  setLimit('');
                  setUsage('');
                }}
              />
            ) : (
              <table className="asset-registry-table registry-fixed">
                <thead>
                  <tr>
                    <SortTh label={tr('Ονομασία')} sortKey="name" sort={order.sort} onSort={order.toggle} />
                    <SortTh label="Barcode" sortKey="barcode" sort={order.sort} onSort={order.toggle} />
                    <SortTh label={tr('Ειδικότητα')} sortKey="specialty" sort={order.sort} onSort={order.toggle} />
                    <SortTh
                      label={tr('Κατασκευαστής')}
                      sortKey="manufacturer"
                      sort={order.sort}
                      onSort={order.toggle}
                    />
                    <SortTh
                      className="col-uses"
                      label={tr('Χρήσεις')}
                      sortKey="uses"
                      sort={order.sort}
                      onSort={order.toggle}
                    />
                    <SortTh label={tr('Κατάσταση')} sortKey="state" sort={order.sort} onSort={order.toggle} />
                    <th>
                      <span className="visually-hidden">{tr('Άνοιγμα')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.visible.map(t => (
                    <tr key={t.id}>
                      <td>
                        <div className="registry-asset-name">
                          <AssetTypeIcon kind="TOOL" maxUses={t.maxUses} wearCheck={t.wearCheck} framed size={15} />
                          <span>
                            <Link className="row-title-link" to={`/tools/${t.id}`}>
                              {t.name}
                            </Link>
                            <ColorMarker tapes={effectiveToolMarker(t)} size="sm" />
                            <small className="row-sub">
                              <span className="mono registry-row-barcode">{t.barcode}</span>
                              {[t.code, t.serialNumber && `S/N ${t.serialNumber}`]
                                .filter(Boolean)
                                .map(part => ` · ${part}`)}
                            </small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <Link className="mono strong-link" to={`/tools/${t.id}`}>
                          {t.barcode}
                        </Link>
                      </td>
                      <td className="cell-nowrap">{trData(t.specialty) || '—'}</td>
                      <td>{t.manufacturer || '—'}</td>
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
                        {/* Every row of this page is in stock: that is plain text, a badge only for another state. */}
                        {t.state === 'IN_STOCK' ? (
                          <span className="stock-state-plain">{statusLabel(t.state)}</span>
                        ) : (
                          <StatusBadge value={t.state} />
                        )}
                      </td>
                      <td>
                        <Link className="icon-link" to={`/tools/${t.id}`} aria-label={tr('Άνοιγμα {0}', t.barcode)}>
                          <ChevronRight size={17} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {rows.hasMore && <MoreRows colSpan={1} onVisible={rows.showMore} />}
                </tbody>
              </table>
            )}
          </ScrollableListPanel>
        </>
      )}
    </div>
  );
}
