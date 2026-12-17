import {displayAssetName} from '../../core/demoNames';
import AssetFilterBar from '../../components/assets/AssetFilterBar';
import {useEffect, useMemo, useRef, useState} from 'react';
import ExpiryBadge from '../../components/ui/ExpiryBadge';
import {STERILE_STATES, expiryFilterOptions, expiryStatus, formatExpiry, matchesExpiry} from '../../core/sterileExpiry';
import {limitFilterOptions, matchesUsage, usageFilterOptions} from '../../core/usageFilter';
import {useLibraries} from '../../core/LibraryStore';
import {Link, useLocation, useNavigate, useSearchParams} from 'react-router-dom';
import {ArrowLeft, ChevronRight, ClipboardList, Layers3, Wrench} from 'lucide-react';
import {useSurgi} from '../../store/SurgiStore';
import AssetTypeIcon from '../../components/assets/AssetTypeIcon';
import type {SetAsset, Tool} from '../../types/domain';
import {tr, trData} from '../../i18n';
import {statusLabel} from '../../components/ui/statusLabel';
import {presetPath, useRememberedState} from '../../core/listMemory';
import QuickFilters from '../../components/ui/QuickFilters';
import ColorMarker from '../../components/assets/ColorMarker';
import {effectiveToolMarker} from '../../core/colorTapes';
import DownloadMenu from '../../components/ui/DownloadMenu';

type Category = 'SETS' | 'TOOLS';
type StatusFilter = 'ALL' | 'IN_DEPARTMENT' | 'STERILIZATION' | 'READY';
type DepartmentItem = {kind: 'SET' | 'TOOL'; asset: SetAsset | Tool};
const departmentStateLabel: Record<string, string> = {
  IN_DEPARTMENT: 'Στο τμήμα',
  READY_FOR_PICKUP: 'Έτοιμο για παραλαβή',
  SERVICE: 'Service',
  LOST: 'Απολεσθέν',
};

/** Every state the department counts as «Σε αποστείρωση»: the row shows that one badge, the stage under it. */
const IN_STERILIZATION_STATES: string[] = [
  'PENDING_STERILIZATION',
  'IN_WASHING',
  'IN_PREPARATION',
  'IN_PACKAGING',
  'IN_STERILIZATION',
  'AWAITING_RELEASE',
  'IN_STORAGE',
];
// Where it is inside Sterilization, as every list says it («Σε καθαρισμό», «Στον κλίβανο»…).
const sterilizationStage = (state: string) => statusLabel(state);

export default function DepartmentPage() {
  const {sets, tools, issues, currentUser, role} = useSurgi();
  // From the Overview, the admin and Sterilization look at one department as the department sees it.
  const [params] = useSearchParams();
  const viewing = role === 'DEPARTMENT' ? '' : params.get('d') || '';
  const dept = viewing || currentUser.department;
  const lastOpenedKey =
    typeof window !== 'undefined' ? sessionStorage.getItem('surgitrack.department.lastAsset') : null;
  // Sets and standalone instruments are two entries of the department's menu (/department, /department/tools).
  // Someone viewing a department from the Overview stays on the Overview's page and switches here.
  const {pathname} = useLocation();
  const navigate = useNavigate();
  const [viewedCategory, setViewedCategory] = useState<Category>('SETS');
  const category: Category = viewing ? viewedCategory : pathname === '/department/tools' ? 'TOOLS' : 'SETS';
  const setCategory = (next: Category) =>
    viewing ? setViewedCategory(next) : navigate(next === 'TOOLS' ? '/department/tools' : '/department');
  const [statusFilter, setStatusFilter] = useRememberedState<StatusFilter>('statusFilter', 'ALL');
  const [query, setQuery] = useRememberedState('query', '');
  const [specialty, setSpecialty] = useRememberedState('specialty', '');
  const [manufacturer, setManufacturer] = useRememberedState('manufacturer', '');
  const [limit, setLimit] = useRememberedState('limit', '');
  const [usage, setUsage] = useRememberedState('usage', '');
  const [expiry, setExpiry] = useRememberedState('expiry', '');
  const {systemSettings} = useLibraries();
  const [lastOpened, setLastOpened] = useState(lastOpenedKey);
  const highlightedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (highlightedRef.current) {
      highlightedRef.current.scrollIntoView({block: 'nearest'});
    }
  }, [category, statusFilter]);

  const departmentSets = useMemo(() => sets.filter(item => item.department === dept), [sets, dept]);
  const departmentTools = useMemo(
    () => tools.filter(item => item.department === dept && item.mode === 'STANDALONE'),
    [tools, dept],
  );
  const sourceItems: DepartmentItem[] =
    category === 'SETS'
      ? departmentSets.map(asset => ({kind: 'SET', asset}))
      : departmentTools.map(asset => ({kind: 'TOOL', asset}));
  // The counts are of what this page lists: the Sets, or the standalone instruments.
  const ready = sourceItems.filter(item => item.asset.state === 'READY_FOR_PICKUP').length;
  const inSterilization = sourceItems.filter(item => IN_STERILIZATION_STATES.includes(item.asset.state)).length;
  const atDepartment = sourceItems.filter(item => item.asset.state === 'IN_DEPARTMENT').length;
  // The open issues of what this page lists (an issue names its Set or instrument by barcode first). On the Sets page a
  // problem reported on an instrument inside one of the Sets counts too (as on the Set card).
  // A replaced label keeps its old barcode in legacyBarcodes, and an issue keeps naming the old one.
  const listedBarcodes = new Set<string>();
  const addCodes = (item: {barcode: string; legacyBarcodes?: string[]}) => {
    for (const code of [item.barcode, ...(item.legacyBarcodes || [])]) listedBarcodes.add(code.toUpperCase());
  };
  for (const item of sourceItems) addCodes(item.asset);
  if (category === 'SETS') {
    const setIds = new Set(departmentSets.map(set => set.id));
    for (const tool of tools) if (tool.setId && setIds.has(tool.setId)) addCodes(tool);
  }
  const openIssues = issues.filter(
    issue =>
      issue.department === dept &&
      issue.status === 'OPEN' &&
      listedBarcodes.has(issue.asset.split(' · ')[0].trim().toUpperCase()),
  ).length;
  const specialties = [...new Set(sourceItems.map(item => item.asset.specialty?.trim()).filter(Boolean))].sort((a, b) =>
    a!.localeCompare(b!, 'el'),
  ) as string[];
  const manufacturers = [...new Set(sourceItems.map(item => item.asset.manufacturer?.trim()).filter(Boolean))].sort(
    (a, b) => a!.localeCompare(b!, 'el'),
  ) as string[];
  // A Set's uses are its own and those of its instruments with a limit (as on the Sets list).
  const livesOf = (item: DepartmentItem) =>
    item.kind === 'SET'
      ? [item.asset, ...tools.filter(t => t.setId === item.asset.id && (t.maxUses || t.wearCheck))]
      : [item.asset];
  const visibleItems = sourceItems.filter(item => {
    const stateOk =
      statusFilter === 'ALL' ||
      (statusFilter === 'IN_DEPARTMENT' && item.asset.state === 'IN_DEPARTMENT') ||
      (statusFilter === 'STERILIZATION' && IN_STERILIZATION_STATES.includes(item.asset.state)) ||
      (statusFilter === 'READY' && item.asset.state === 'READY_FOR_PICKUP');
    const haystack =
      `${item.asset.name} ${item.asset.code} ${item.asset.barcode} ${item.asset.specialty} ${(item.asset as Tool).manufacturer || ''}`.toLowerCase();
    const specialtyOk = !specialty || item.asset.specialty?.trim() === specialty;
    const manufacturerOk = !manufacturer || item.asset.manufacturer?.trim() === manufacturer;
    const usageOk =
      (!limit && !usage) ||
      (matchesUsage(limit, livesOf(item), systemSettings.usageWarningThreshold) &&
        matchesUsage(usage, livesOf(item), systemSettings.usageWarningThreshold));
    return (
      stateOk &&
      specialtyOk &&
      manufacturerOk &&
      usageOk &&
      matchesExpiry(expiry, item.asset) &&
      haystack.includes(query.trim().toLowerCase())
    );
  });
  const stateText = (state: string) =>
    IN_STERILIZATION_STATES.includes(state)
      ? `${tr('Σε αποστείρωση')} · ${sterilizationStage(state)}`
      : tr(departmentStateLabel[state] || state);
  const pageTitle = category === 'TOOLS' ? tr('Μεμονωμένα εργαλεία') : tr('Σετ εργαλείων');

  return (
    <div className="department-workspace">
      <header className="department-header">
        <div>
          <span className="eyebrow">{category === 'TOOLS' ? tr('ΜΕΜΟΝΩΜΕΝΑ ΕΡΓΑΛΕΙΑ') : tr('ΣΕΤ ΕΡΓΑΛΕΙΩΝ')}</span>
          {/* The page's name as its menu entry says it; the department leads the line under it. Viewing a department
              from the Overview, its name is the title (the tabs below choose Sets or instruments). */}
          <h1>{viewing ? trData(dept) : pageTitle}</h1>
          <p>
            {viewing ? '' : `${trData(dept)} · `}
            {category === 'TOOLS'
              ? tr('Τα μεμονωμένα εργαλεία του τμήματος, και η αποστολή στην Αποστείρωση.')
              : tr('Τα Σετ του τμήματος, και η αποστολή στην Αποστείρωση.')}
          </p>
        </div>
        {viewing ? (
          <Link className="department-user-sign department-back" to="/overview">
            <ArrowLeft size={18} />
            <span>{tr('Προβολή τμήματος')}</span>
            <strong>{tr('Πίσω στην Επισκόπηση')}</strong>
          </Link>
        ) : null}
      </header>

      <QuickFilters
        items={[
          {
            key: 'ALL',
            label: tr('Όλα'),
            count: sourceItems.length,
            active: statusFilter === 'ALL',
            onClick: () => setStatusFilter('ALL'),
          },
          ...(
            [
              {filter: 'IN_DEPARTMENT', label: tr('Στο τμήμα'), count: atDepartment},
              {filter: 'STERILIZATION', label: tr('Σε αποστείρωση'), count: inSterilization},
              {
                filter: 'READY',
                label: tr('Έτοιμα για παραλαβή'),
                count: ready,
                tone: ready ? ('good' as const) : undefined,
              },
            ] as const
          ).map(k => ({
            key: k.filter,
            label: k.label,
            count: k.count,
            tone: 'tone' in k ? k.tone : undefined,
            active: statusFilter === k.filter,
            onClick: () => setStatusFilter(statusFilter === k.filter ? 'ALL' : k.filter),
          })),
          {
            key: 'ISSUES',
            label: tr('Ανοικτές εκκρεμότητες'),
            hint: tr('Ανοίγει τις Εκκρεμότητες του τμήματος'),
            count: openIssues,
            tone: openIssues ? 'warn' : undefined,
            active: false,
            onClick: () => navigate(presetPath('/issues', {status: 'OPEN', department: dept})),
          },
        ]}
      />

      {/* The department's own menu chooses Sets or instruments; the admin viewing a department switches here. */}
      {viewing && (
        <div className="department-category-tabs">
          <button className={category === 'SETS' ? 'active' : ''} onClick={() => setCategory('SETS')}>
            <Layers3 size={19} />
            <span>
              <strong>{tr('Σετ εργαλείων')}</strong>
              <small>
                {departmentSets.length} {tr('Σετ του τμήματος')}
              </small>
            </span>
            <b>{departmentSets.length}</b>
          </button>
          <button className={category === 'TOOLS' ? 'active' : ''} onClick={() => setCategory('TOOLS')}>
            <Wrench size={19} />
            <span>
              <strong>{tr('Μεμονωμένα εργαλεία')}</strong>
              <small>
                {departmentTools.length} {tr('εργαλεία σε αυτόνομη χρήση')}
              </small>
            </span>
            <b>{departmentTools.length}</b>
          </button>
        </div>
      )}
      {/* The bar every list has, above the list: search · Φίλτρα · Λήψη. */}
      <AssetFilterBar
        query={query}
        onQueryChange={setQuery}
        placeholder={tr('Ονομασία, κωδικός ή barcode…')}
        filters={[
          {
            key: 'specialty',
            label: tr('Ειδικότητα'),
            value: specialty,
            placeholder: tr('Όλες οι ειδικότητες'),
            options: specialties.map(value => ({value, label: trData(value)})),
            onChange: setSpecialty,
          },
          {
            key: 'manufacturer',
            label: tr('Εταιρεία'),
            value: manufacturer,
            placeholder: tr('Όλες οι εταιρείες'),
            options: manufacturers.map(value => ({value, label: value})),
            onChange: setManufacturer,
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
          <DownloadMenu
            disabled={!visibleItems.length}
            table={() => ({
              title: `${pageTitle} · ${trData(dept)}`,
              headers: [
                tr('Ονομασία'),
                'Barcode',
                tr('Κωδικός'),
                tr('Ειδικότητα'),
                tr('Κατάσταση'),
                tr('Λήξη'),
                tr('Χρήσεις'),
              ],
              rows: visibleItems.map(({asset}) => [
                displayAssetName(asset.name),
                asset.barcode,
                asset.code || '',
                trData(asset.specialty),
                stateText(asset.state),
                asset.sterileUntil && (STERILE_STATES as readonly string[]).includes(asset.state)
                  ? formatExpiry(asset.sterileUntil)
                  : '',
                asset.maxUses ? `${asset.uses || 0} / ${asset.maxUses}` : '',
              ]),
            })}
          />
        }
      />
      <section className="department-assets-panel">
        {/* The column titles only over rows. */}
        {visibleItems.length > 0 && (
          <div className="department-list-head" aria-hidden="true">
            <span />
            <span>{tr('Ονομασία')}</span>
            <span>{tr('Κατάσταση')}</span>
            <span>{tr('Λήξη')}</span>
            <span>{tr('Χρήσεις')}</span>
            <span />
          </div>
        )}
        <div
          className="department-asset-list"
          role="region"
          tabIndex={0}
          aria-label={tr('Σετ και εργαλεία του τμήματος')}
        >
          {visibleItems.length ? (
            visibleItems.map(({kind, asset}) => {
              const memberCount = kind === 'SET' ? tools.filter(tool => tool.setId === asset.id).length : undefined;
              const href = kind === 'SET' ? `/sets/${asset.id}` : `/tools/${asset.id}`;
              const rowKey = `${kind}:${asset.id}`;
              const isLastOpened = lastOpened === rowKey;
              return (
                <article
                  ref={node => {
                    if (isLastOpened) highlightedRef.current = node;
                  }}
                  className={`department-asset-row ${isLastOpened ? 'last-opened' : ''}`}
                  key={`${kind}-${asset.id}`}
                >
                  <Link
                    className="department-asset-open"
                    to={href}
                    onClick={() => {
                      sessionStorage.setItem('surgitrack.department.lastAsset', rowKey);
                      setLastOpened(rowKey);
                    }}
                  >
                    <AssetTypeIcon
                      kind={kind}
                      maxUses={kind === 'TOOL' ? asset.maxUses : undefined}
                      wearCheck={kind === 'TOOL' ? (asset as Tool).wearCheck : undefined}
                      framed
                      className="department-asset-icon"
                      size={19}
                    />
                    <div className="department-asset-identity">
                      <strong>
                        {displayAssetName(asset.name)}{' '}
                        <ColorMarker
                          size="sm"
                          tapes={
                            kind === 'SET'
                              ? (asset as SetAsset).colorTapes
                              : effectiveToolMarker(
                                  asset as Tool,
                                  sets.find(s => s.id === (asset as Tool).setId),
                                )
                          }
                        />
                      </strong>
                      <small>
                        <span className="mono">{asset.barcode}</span>
                        {asset.code && asset.code !== asset.name ? ` · ${asset.code}` : ''}
                        {asset.specialty?.trim() ? ` · ${trData(asset.specialty)}` : ''}
                        {kind === 'SET' ? tr(' · {0}/{1} εργαλεία', memberCount, (asset as SetAsset).expected) : ''}
                      </small>
                    </div>
                    <div className="department-asset-state">
                      <small>{tr('Κατάσταση')}</small>
                      {IN_STERILIZATION_STATES.includes(asset.state) ? (
                        <>
                          <span className="badge badge-in_sterilization">{tr('Σε αποστείρωση')}</span>
                          <small className="department-stage">{sterilizationStage(asset.state)}</small>
                        </>
                      ) : (
                        <span className={`badge badge-${asset.state.toLowerCase()}`}>
                          {tr(departmentStateLabel[asset.state] || asset.state)}
                        </span>
                      )}
                    </div>
                    {/* The expiry in its own column (the date of sterilization on hover), so the lists line up. */}
                    <div
                      className={`department-asset-expiry${
                        asset.sterileUntil && (STERILE_STATES as readonly string[]).includes(asset.state)
                          ? ''
                          : ' no-expiry'
                      }`}
                    >
                      {asset.sterileUntil && (STERILE_STATES as readonly string[]).includes(asset.state)
                        ? (() => {
                            const status = expiryStatus(asset.sterileUntil, asset.shelfLifeMonths);
                            return status.state === 'OK' ? (
                              <span
                                title={
                                  asset.sterilizedOn
                                    ? tr('Αποστείρωση {0}', formatExpiry(asset.sterilizedOn))
                                    : undefined
                                }
                              >
                                {formatExpiry(asset.sterileUntil)}
                              </span>
                            ) : (
                              <ExpiryBadge entry={status} />
                            );
                          })()
                        : '—'}
                    </div>
                    <div className="department-asset-uses">
                      {/* Only what is counted: a limit, or a wear check. */}
                      {asset.maxUses ? (
                        <>
                          <small>{tr('Χρήσεις')}</small>
                          <strong>{`${asset.uses || 0} / ${asset.maxUses}`}</strong>
                        </>
                      ) : kind === 'TOOL' && (asset as Tool).wearCheck ? (
                        <>
                          <small>{tr('Χρήσεις')}</small>
                          <strong>{asset.uses || 0}</strong>
                        </>
                      ) : null}
                    </div>
                    <ChevronRight size={19} />
                  </Link>
                </article>
              );
            })
          ) : (
            <div className="department-empty">
              <ClipboardList size={28} />
              {/* Why it is empty: nothing registered yet, or nothing that matches the choices. */}
              {sourceItems.length === 0 ? (
                <>
                  <strong>
                    {category === 'TOOLS'
                      ? tr('Το τμήμα δεν έχει ακόμα μεμονωμένα εργαλεία.')
                      : tr('Το τμήμα δεν έχει ακόμα Σετ.')}
                  </strong>
                  <span>{tr('Εμφανίζονται εδώ μόλις καταχωριστούν στο τμήμα.')}</span>
                </>
              ) : (
                <>
                  <strong>{tr('Δεν υπάρχουν εγγραφές με αυτά τα φίλτρα.')}</strong>
                  <span>{tr('Αλλάξτε κατηγορία, κατάσταση ή αναζήτηση.')}</span>
                </>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
