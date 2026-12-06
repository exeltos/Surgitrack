import AssetFilterBar from '../../components/assets/AssetFilterBar';
import {useEffect, useMemo, useRef, useState} from 'react';
import ExpiryBadge from '../../components/ui/ExpiryBadge';
import {STERILE_STATES, expiryStatus, formatExpiry} from '../../core/sterileExpiry';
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
  const openIssues = issues.filter(issue => issue.department === dept && issue.status === 'OPEN').length;
  const visibleItems = sourceItems.filter(item => {
    const stateOk =
      statusFilter === 'ALL' ||
      (statusFilter === 'IN_DEPARTMENT' && item.asset.state === 'IN_DEPARTMENT') ||
      (statusFilter === 'STERILIZATION' && IN_STERILIZATION_STATES.includes(item.asset.state)) ||
      (statusFilter === 'READY' && item.asset.state === 'READY_FOR_PICKUP');
    const haystack =
      `${item.asset.name} ${item.asset.code} ${item.asset.barcode} ${item.asset.specialty} ${(item.asset as Tool).manufacturer || ''}`.toLowerCase();
    return stateOk && haystack.includes(query.trim().toLowerCase());
  });

  return (
    <div className="department-workspace">
      <header className="department-header">
        <div>
          <span className="eyebrow">{category === 'TOOLS' ? tr('ΜΕΜΟΝΩΜΕΝΑ ΕΡΓΑΛΕΙΑ') : tr('ΣΕΤ ΕΡΓΑΛΕΙΩΝ')}</span>
          <h1>{trData(dept)}</h1>
          <p>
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
      {/* The search on the bar every list has, above the list. */}
      <AssetFilterBar query={query} onQueryChange={setQuery} placeholder={tr('Ονομασία, κωδικός ή barcode...')} />
      <section className="department-assets-panel">
        <div className="department-list-head" aria-hidden="true">
          <span />
          <span>{tr('Ονομασία')}</span>
          <span>{tr('Κατάσταση')}</span>
          <span>{tr('Λήξη')}</span>
          <span>{tr('Χρήσεις')}</span>
          <span />
        </div>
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
                        {asset.name}{' '}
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
              <strong>{tr('Δεν υπάρχουν εγγραφές με αυτά τα φίλτρα.')}</strong>
              <span>{tr('Άλλαξε κατηγορία, κατάσταση ή αναζήτηση.')}</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
