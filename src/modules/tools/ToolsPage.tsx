import {displayAssetName} from '../../core/demoNames';
import {isPlatformOwner} from '../../core/platformOnly';
import {ListEmpty} from '../../components/ui/EmptyState';
import {useBrowseList} from '../../core/browseList';
import {useDeferredValue, useMemo} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import {Plus, ChevronRight, FileSpreadsheet, SpellCheck2, MoreHorizontal} from 'lucide-react';
import {limitFilterOptions, matchesUsage, usageFilterOptions} from '../../core/usageFilter';
import type {Tool} from '../../types/domain';
import {usesOnDay, type UsesOnDay} from '../../core/usageHistory';
import ListExport from '../../components/ui/ListExport';
import {toolsExportTable, toolsGroupedExportTable} from '../../core/assetExport';
import {isExhausted} from '../../core/usageStatus';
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
import ActionMenu from '../../components/ui/ActionMenu';
import AppButton from '../../components/ui/AppButton';
import ScrollableListPanel from '../../components/ui/ScrollableListPanel';
import PageHeader from '../../components/ui/PageHeader';
import QuickFilters from '../../components/ui/QuickFilters';
import {tr, trData} from '../../i18n';
import {useRememberedState} from '../../core/listMemory';
import ColorMarker from '../../components/assets/ColorMarker';
import {effectiveToolMarker} from '../../core/colorTapes';

/** What the search looks in, kept per record (a record is a new object whenever it changes). */
const haystacks = new WeakMap<object, string>();
const haystack = (t: {
  barcode: string;
  name: string;
  code: string;
  serialNumber?: string;
  manufacturer?: string;
  specialty?: string;
  department?: string;
  ownerName?: string;
}) => {
  let text = haystacks.get(t);
  if (text === undefined) {
    text =
      `${t.barcode} ${t.name} ${t.code} ${t.serialNumber || ''} ${t.manufacturer} ${t.specialty} ${t.department || ''} ${t.ownerName || ''}`.toLowerCase();
    haystacks.set(t, text);
  }
  return text;
};

export default function ToolsPage() {
  const {tools, sets, can, organizationId, movements} = useSurgi();
  const onDay = (day?: string) => (day ? usesOnDay(tools, movements, day) : undefined);
  const navigate = useNavigate();
  const [q, setQ] = useRememberedState('q', '');
  // The list follows the search a moment later, so typing stays quick in a large hospital's list.
  const searched = useDeferredValue(q);
  const [department, setDepartment] = useRememberedState('department', '');
  const [specialty, setSpecialty] = useRememberedState('specialty', '');
  const [manufacturer, setManufacturer] = useRememberedState('manufacturer', '');
  const [state, setState] = useRememberedState('state', '');
  const [limit, setLimit] = useRememberedState('limit', '');
  const [usage, setUsage] = useRememberedState('usage', '');
  const {systemSettings} = useLibraries();
  const [mode, setMode] = useRememberedState('mode', '');
  const kpi = kpiFilters({
    q: [q, setQ],
    department: [department, setDepartment],
    specialty: [specialty, setSpecialty],
    manufacturer: [manufacturer, setManufacturer],
    state: [state, setState],
    mode: [mode, setMode],
    limit: [limit, setLimit],
    usage: [usage, setUsage],
  });
  // The usage filters judge the instrument as it is, or as it was on the day chosen for a download.
  const matchesList = (t: Tool, view: Tool = t) =>
    (!department || t.department === department) &&
    (!specialty || t.specialty === specialty) &&
    (!manufacturer || t.manufacturer === manufacturer) &&
    matchesUsage(limit, [view], systemSettings.usageWarningThreshold) &&
    matchesUsage(usage, [view], systemSettings.usageWarningThreshold) &&
    (!state || t.state === state) &&
    (!mode || t.mode === mode) &&
    haystack(t).includes(searched.toLowerCase());
  const filtered = tools.filter(t => matchesList(t));
  const listOn = (history?: UsesOnDay) =>
    history ? tools.filter(t => matchesList(t, {...t, uses: history.byId.get(t.id)?.uses ?? t.uses})) : filtered;
  const values = (key: 'department' | 'specialty' | 'manufacturer' | 'state' | 'mode') =>
    [...new Set(tools.map(t => String(t[key] || '')).filter(Boolean))].sort();
  const setsById = useMemo(() => new Map(sets.map(s => [s.id, s])), [sets]);
  const filterKey = [searched, department, specialty, manufacturer, state, mode, limit, usage].join('|');
  const order = useTableSort(filtered, {
    name: t => t.name,
    barcode: t => t.barcode,
    specialty: t => trData(t.specialty),
    place: t =>
      t.mode === 'SET_MEMBER' && t.setId
        ? setsById.get(t.setId)?.name
        : t.mode === 'STOCK'
          ? tr('Απόθεμα')
          : tr('Μεμονωμένο'),
    uses: t => (t.maxUses ? t.uses : undefined),
    state: t => statusLabel(t.state),
  });
  useBrowseList('/tools', order.rows);
  const rows = useProgressiveList(order.rows, `${filterKey}|${order.sort?.key}:${order.sort?.dir}`);
  return (
    <div className="tools-list-workspace">
      <PageHeader
        title={tr('Όλα τα εργαλεία')}
        description={tr('Όλα τα φυσικά εργαλεία: σε απόθεμα, σε σετ ή μεμονωμένα.')}
        actions={
          can('asset.create') ? (
            <div className="page-head-actions">
              {/* The occasional tools in one menu: the new instrument is the page's one button. */}
              <ActionMenu
                icon={<MoreHorizontal size={17} />}
                label={tr('Ενέργειες')}
                align="right"
                items={[
                  // The name check rewrites names across the hospital: the platform owner's alone.
                  ...(can('asset.edit') && isPlatformOwner()
                    ? [
                        {
                          key: 'names',
                          icon: <SpellCheck2 size={15} />,
                          label: tr('Έλεγχος ονομασιών'),
                          onSelect: () => navigate('/tools/names'),
                        },
                      ]
                    : []),
                  ...(organizationId
                    ? [
                        {
                          key: 'import',
                          icon: <FileSpreadsheet size={15} />,
                          label: tr('Μαζική εισαγωγή'),
                          onSelect: () => navigate('/import'),
                        },
                      ]
                    : []),
                ]}
              />
              <AppButton variant="primary" icon={<Plus size={17} />} onClick={() => navigate('/tools/new')}>
                {tr('Νέο Εργαλείο')}
              </AppButton>
            </div>
          ) : undefined
        }
      />
      <QuickFilters
        items={[
          {label: tr('Όλα'), count: tools.length, ...kpi()},
          {
            label: tr('Σε Σετ'),
            count: tools.filter(t => t.mode === 'SET_MEMBER').length,
            ...kpi({mode: 'SET_MEMBER'}),
          },
          {
            label: tr('Μεμονωμένα'),
            count: tools.filter(t => t.mode === 'STANDALONE').length,
            ...kpi({mode: 'STANDALONE'}),
          },
          {label: tr('Απόθεμα'), count: tools.filter(t => t.mode === 'STOCK').length, ...kpi({mode: 'STOCK'})},
        ]}
      />
      <div className="asset-list-controls">
        <AssetFilterBar
          query={q}
          onQueryChange={setQ}
          placeholder={tr('Ονομασία, κωδικός, barcode, σειριακός αριθμός…')}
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
              key: 'mode',
              value: mode,
              placeholder: tr('Όλες οι θέσεις'),
              options: [
                {value: 'STOCK', label: tr('Απόθεμα')},
                {value: 'SET_MEMBER', label: tr('Σετ εργαλείων')},
                {value: 'STANDALONE', label: tr('Μεμονωμένα σε χρήση')},
              ],
              onChange: setMode,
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
                  return toolsExportTable(listOn(history), tr('Εργαλεία'), history);
                }}
                pickDay
                grouped={day => {
                  const history = onDay(day);
                  return toolsGroupedExportTable(
                    listOn(history),
                    tr('Εργαλεία'),
                    systemSettings.usageWarningThreshold,
                    history,
                  );
                }}
                disabled={filtered.length === 0}
              />
            </>
          }
        />
      </div>
      <ScrollableListPanel ariaLabel={tr('Λίστα εργαλείων')}>
        {filtered.length === 0 ? (
          <ListEmpty
            total={tools.length}
            none={{
              title: tr('Δεν υπάρχουν εργαλεία ακόμα'),
              description: tr('Προσθέστε το πρώτο εργαλείο ή φορτώστε όλο το μητρώο σας από ένα αρχείο Excel.'),
              actions: can('asset.create') ? (
                <>
                  <AppButton variant="primary" icon={<Plus size={17} />} onClick={() => navigate('/tools/new')}>
                    {tr('Νέο Εργαλείο')}
                  </AppButton>
                  {organizationId && (
                    <AppButton icon={<FileSpreadsheet size={17} />} onClick={() => navigate('/import')}>
                      {tr('Μαζική εισαγωγή')}
                    </AppButton>
                  )}
                </>
              ) : undefined,
            }}
            onClear={() => {
              setQ('');
              setDepartment('');
              setSpecialty('');
              setManufacturer('');
              setState('');
              setMode('');
              setLimit('');
              setUsage('');
            }}
          />
        ) : (
          <table className="asset-registry-table registry-fixed tools-registry">
            <thead>
              <tr>
                <SortTh label={tr('Ονομασία')} sortKey="name" sort={order.sort} onSort={order.toggle} />
                <SortTh label="Barcode" sortKey="barcode" sort={order.sort} onSort={order.toggle} />
                <SortTh label={tr('Ειδικότητα')} sortKey="specialty" sort={order.sort} onSort={order.toggle} />
                <SortTh label={tr('Θέση')} sortKey="place" sort={order.sort} onSort={order.toggle} />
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
              {rows.visible.map(t => {
                const set = t.setId ? setsById.get(t.setId) : undefined;
                return (
                  <tr key={t.id}>
                    <td>
                      <div className="registry-asset-name">
                        <AssetTypeIcon kind="TOOL" maxUses={t.maxUses} wearCheck={t.wearCheck} framed size={15} />
                        <span>
                          <Link className="row-title-link" to={`/tools/${t.id}`}>
                            {displayAssetName(t.name)}
                          </Link>
                          <ColorMarker tapes={effectiveToolMarker(t, set)} size="sm" />
                          <small className="row-sub">
                            <span className="mono registry-row-barcode">{t.barcode}</span>
                            {[t.manufacturer, t.code, t.serialNumber && `S/N ${t.serialNumber}`]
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
                    <td>
                      {t.mode === 'SET_MEMBER' && set ? (
                        <>
                          <Link className="row-title-link tools-place-set" to={`/sets/${set.id}`}>
                            {displayAssetName(set.name)}
                          </Link>
                          <small className="row-sub mono">{set.barcode}</small>
                        </>
                      ) : t.mode === 'STOCK' ? (
                        <b>{tr('Απόθεμα')}</b>
                      ) : (
                        <>
                          <b>{tr('Μεμονωμένο')}</b>
                          <small className="row-sub">{trData(t.department) || '—'}</small>
                        </>
                      )}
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
                    <td>
                      <Link className="icon-link" to={`/tools/${t.id}`} aria-label={tr('Άνοιγμα {0}', t.barcode)}>
                        <ChevronRight size={17} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {rows.hasMore && <MoreRows colSpan={1} onVisible={rows.showMore} />}
            </tbody>
          </table>
        )}
      </ScrollableListPanel>
    </div>
  );
}
