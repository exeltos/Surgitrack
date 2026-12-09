import {displayAssetName} from '../../core/demoNames';
import {useMemo, useState, type ReactNode} from 'react';
import {ArrowRightLeft, Building2, CircleCheck, Layers3, PackageOpen, SearchX, Unlink, Wrench} from 'lucide-react';
import AppButton from '../ui/AppButton';
import {useSurgi} from '../../store/SurgiStore';
import {useLibraries} from '../../core/LibraryStore';
import {tr, trData} from '../../i18n';
import {useSetColorQuestion} from './useSetColorQuestion';
import type {SetAsset, Tool} from '../../types/domain';
import {EMPTY_COLOR_PLAN} from '../../core/colorTapes';

type ToolAction = 'DEPARTMENT' | 'MOVE' | 'REMOVE' | 'STOCK' | 'SERVICE' | 'LOST' | 'RETURN';
type SetAction = 'DEPARTMENT' | 'SERVICE' | 'LOST' | 'RETURN';
type Choice<T> = {id: T; icon: ReactNode; title: string; hint: string; danger?: boolean};

/**
 * Management of one instrument or Set by the hospital admin or the sterilization supervisor:
 * department, move between Sets, back to stock, service, lost / found. Every change is written to the
 * history and can be taken back for a few seconds.
 */
export default function AssetManageModal({
  kind,
  asset,
  onClose,
}: {
  kind: 'TOOL' | 'SET';
  asset: Tool | SetAsset;
  onClose: () => void;
}) {
  const {
    sets,
    issues,
    moveTool,
    markLost,
    returnToService,
    sendSetToService,
    assignDepartment,
    resolveIssues,
    applyColorPlan,
    undoable,
  } = useSurgi();
  const {departments} = useLibraries();
  const colorQuestion = useSetColorQuestion();
  const tool = kind === 'TOOL' ? (asset as Tool) : undefined;
  const out = asset.state === 'LOST' || asset.state === 'SERVICE';
  const inSet = tool?.mode === 'SET_MEMBER' && !!tool.setId;
  // A member of a Set that is itself lost or in service follows its Set: it is managed there.
  const parentSet = tool?.setId ? sets.find(s => s.id === tool.setId) : undefined;
  const followsSet = !!parentSet && (parentSet.state === 'LOST' || parentSet.state === 'SERVICE');

  const toolChoices: Array<Choice<ToolAction>> = out
    ? [
        {
          id: 'RETURN',
          icon: <CircleCheck size={18} />,
          title:
            asset.state === 'LOST' ? tr('Βρέθηκε · επιστροφή στο Απόθεμα') : tr('Επιστροφή από Service στο Απόθεμα'),
          hint: tr('Το εργαλείο ξαναμπαίνει σε χρήση και μπορεί να μπει σε Σετ.'),
        },
      ]
    : [
        ...(!inSet
          ? [
              {
                id: 'DEPARTMENT' as const,
                icon: <Building2 size={18} />,
                title: tool?.mode === 'STOCK' ? tr('Καταχώριση σε τμήμα') : tr('Αλλαγή τμήματος'),
                hint: tr('Το εργαλείο ανήκει πλέον στο τμήμα που επιλέγετε.'),
              },
            ]
          : []),
        {
          id: 'MOVE',
          icon: <ArrowRightLeft size={18} />,
          title: inSet ? tr('Μετακίνηση σε άλλο Σετ') : tr('Τοποθέτηση σε Σετ'),
          hint: tr('Το εργαλείο φεύγει από το τωρινό του Σετ και μπαίνει στο νέο.'),
        },
        ...(inSet
          ? [
              {
                id: 'REMOVE' as const,
                icon: <Unlink size={18} />,
                title: tr('Αφαίρεση από το Σετ ως μεμονωμένο'),
                hint: tr('Μένει στο ίδιο τμήμα ως μεμονωμένο εργαλείο.'),
              },
            ]
          : []),
        ...(tool?.mode !== 'STOCK'
          ? [
              {
                id: 'STOCK' as const,
                icon: <PackageOpen size={18} />,
                title: tr('Επιστροφή στο Απόθεμα'),
                hint: tr('Διαθέσιμο για αντικατάσταση ή για νέο Σετ.'),
              },
            ]
          : []),
        {
          id: 'SERVICE',
          icon: <Wrench size={18} />,
          title: tr('Αποστολή σε Service'),
          hint: tr('Για επισκευή ή έλεγχο· ανοίγει εκκρεμότητα.'),
        },
        {
          id: 'LOST',
          icon: <SearchX size={18} />,
          title: tr('Δήλωση απώλειας'),
          hint: tr('Το εργαλείο δεν βρίσκεται· ανοίγει εκκρεμότητα απώλειας.'),
          danger: true,
        },
      ];
  const setChoices: Array<Choice<SetAction>> = out
    ? [
        {
          id: 'RETURN',
          icon: <CircleCheck size={18} />,
          title: asset.state === 'LOST' ? tr('Βρέθηκε · επιστροφή σε χρήση') : tr('Επιστροφή από Service'),
          hint: tr('Το Σετ ξαναμπαίνει σε χρήση στο τμήμα του.'),
        },
      ]
    : [
        {
          id: 'DEPARTMENT',
          icon: <Building2 size={18} />,
          title: asset.department ? tr('Αλλαγή τμήματος') : tr('Καταχώριση σε τμήμα'),
          hint: tr('Το Σετ και τα εργαλεία του ανήκουν πλέον στο τμήμα που επιλέγετε.'),
        },
        {
          id: 'SERVICE',
          icon: <Wrench size={18} />,
          title: tr('Αποστολή Σετ σε Service'),
          hint: tr('Όλο το Σετ βγαίνει από την κυκλοφορία για επισκευή ή έλεγχο.'),
        },
        {
          id: 'LOST',
          icon: <SearchX size={18} />,
          title: tr('Δήλωση απώλειας Σετ'),
          hint: tr('Το Σετ δεν βρίσκεται· ανοίγει εκκρεμότητα απώλειας.'),
          danger: true,
        },
      ];
  const choices: Array<Choice<ToolAction | SetAction>> = kind === 'TOOL' ? toolChoices : setChoices;

  const [action, setAction] = useState<ToolAction | SetAction>(choices[0].id);
  // Problems already reported on this item (by anyone): the action taken here can settle them.
  const openReports = useMemo(
    () => issues.filter(i => i.status === 'OPEN' && i.asset.startsWith(`${asset.barcode} `)),
    [issues, asset.barcode],
  );
  const settles = (a: ToolAction | SetAction) => a === 'SERVICE' || a === 'LOST' || a === 'RETURN';
  const [closing, setClosing] = useState<Set<string>>(
    () => new Set(settles(choices[0].id) ? openReports.map(i => i.id) : []),
  );
  const pickAction = (next: ToolAction | SetAction) => {
    setAction(next);
    setClosing(new Set(settles(next) ? openReports.map(i => i.id) : []));
  };
  const toggleClosing = (id: string) =>
    setClosing(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const [targetSetId, setTargetSetId] = useState('');
  const [setQuery, setSetQuery] = useState('');
  const [note, setNote] = useState('');
  const [department, setDepartment] = useState('');
  // A department change waits for the item to be back from any reprocessing.
  const placeable = asset.state === 'IN_DEPARTMENT' || asset.state === 'IN_STOCK';
  const targets = useMemo(
    () =>
      sets
        // Only Sets that can change composition: not in a reprocessing cycle, not out of use.
        .filter(s => s.id !== tool?.setId && (s.state === 'IN_DEPARTMENT' || s.state === 'IN_STOCK'))
        .filter(s => `${s.barcode} ${s.name} ${s.department}`.toLowerCase().includes(setQuery.toLowerCase())),
    [sets, tool?.setId, setQuery],
  );
  const needsNote = action === 'LOST' || action === 'SERVICE';
  const ready =
    action === 'MOVE'
      ? !!targetSetId
      : action === 'DEPARTMENT'
        ? placeable && !!department && department !== asset.department
        : !needsNote || note.trim().length > 0;

  const confirm = async () => {
    if (!ready || followsSet) return;
    // An instrument with its own color joining a Set: keep it or take the Set's?
    const plan =
      kind === 'TOOL' && action === 'MOVE' ? await colorQuestion.ask([asset.id], targetSetId) : EMPTY_COLOR_PLAN;
    if (!plan) return;
    const chosen = choices.find(c => c.id === action)?.title || '';
    undoable(`${asset.barcode} · ${chosen}`, () => {
      // Settle the chosen reports first, so the action can open its own issue where it needs one.
      resolveIssues(
        openReports.filter(i => closing.has(i.id)).map(i => i.id),
        `${chosen}${note.trim() ? ` · ${note.trim()}` : ''}`,
      );
      if (action === 'DEPARTMENT') assignDepartment(kind, asset.id, department, note.trim());
      else if (kind === 'TOOL') {
        if (action === 'MOVE') {
          moveTool(asset.id, 'SET', targetSetId);
          applyColorPlan(plan, sets.find(s => s.id === targetSetId)?.barcode || '');
        } else if (action === 'REMOVE') moveTool(asset.id, 'REMOVE');
        else if (action === 'STOCK') moveTool(asset.id, 'STOCK');
        else if (action === 'SERVICE') moveTool(asset.id, 'SERVICE', undefined, note.trim());
        else if (action === 'LOST') markLost('TOOL', asset.id, note.trim());
        else returnToService('TOOL', asset.id, note.trim());
      } else if (action === 'SERVICE') sendSetToService(asset.id, note.trim());
      else if (action === 'LOST') markLost('SET', asset.id, note.trim());
      else returnToService('SET', asset.id, note.trim());
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={e => e.currentTarget === e.target && onClose()}>
      <div className="asset-manage-modal" role="dialog" aria-modal="true">
        <header>
          <div>
            <span className="eyebrow">{kind === 'TOOL' ? tr('Διαχείριση εργαλείου') : tr('ΔΙΑΧΕΙΡΙΣΗ ΣΕΤ')}</span>
            <h2>
              <span className="mono">{asset.barcode}</span> · {displayAssetName(asset.name)}
            </h2>
          </div>
        </header>
        {openReports.length > 0 && !followsSet && (
          <section className="asset-manage-reports">
            <b>{tr('Ανοικτές αναφορές προβλήματος')}</b>
            {openReports.map(report => (
              <label key={report.id}>
                <input type="checkbox" checked={closing.has(report.id)} onChange={() => toggleClosing(report.id)} />
                <span>
                  <strong>{trData(report.type)}</strong>
                  <small>
                    {report.note} · {trData(report.department)} · {report.created}
                    {report.reportedBy ? ` · ${report.reportedBy}` : ''}
                  </small>
                </span>
              </label>
            ))}
            <small>{tr('Οι επιλεγμένες αναφορές κλείνουν με αυτή την ενέργεια.')}</small>
          </section>
        )}
        {followsSet && parentSet && (
          <p className="asset-manage-follows">
            {tr(
              'Το εργαλείο ακολουθεί το Σετ {0}, που είναι εκτός χρήσης. Η επιστροφή γίνεται από τη διαχείριση του Σετ.',
              parentSet.barcode,
            )}
          </p>
        )}
        <div className="asset-manage-choices" hidden={followsSet}>
          {choices.map(choice => (
            <button
              key={choice.id}
              type="button"
              className={`${action === choice.id ? 'active' : ''} ${choice.danger ? 'danger' : ''}`}
              onClick={() => pickAction(choice.id)}
            >
              {choice.icon}
              <span>
                <b>{choice.title}</b>
                <small>{choice.hint}</small>
              </span>
            </button>
          ))}
        </div>
        {!followsSet && action === 'MOVE' && (
          <div className="asset-manage-target">
            <label>
              <Layers3 size={16} />
              <input
                type="search"
                value={setQuery}
                onChange={e => setSetQuery(e.target.value)}
                placeholder={tr('Αναζήτηση Σετ με barcode, όνομα ή τμήμα…')}
              />
            </label>
            <div className="asset-manage-sets">
              {targets.map(s => (
                <button
                  key={s.id}
                  type="button"
                  className={targetSetId === s.id ? 'active' : ''}
                  onClick={() => setTargetSetId(s.id)}
                >
                  <b className="mono">{s.barcode}</b>
                  <span>{displayAssetName(s.name)}</span>
                  <small>{s.department || 'Απόθεμα'}</small>
                </button>
              ))}
              {targets.length === 0 && <p>{tr('Δεν βρέθηκαν Σετ.')}</p>}
            </div>
          </div>
        )}
        {!followsSet && action === 'DEPARTMENT' && (
          <div className="asset-manage-target">
            {placeable ? (
              <label>
                <Building2 size={16} />
                <select value={department} onChange={e => setDepartment(e.target.value)} aria-label={tr('Τμήμα')}>
                  <option value="">{tr('Επιλέξτε τμήμα…')}</option>
                  {departments
                    .filter(d => d.active !== false)
                    .map(d => (
                      <option key={d.id} value={d.el} disabled={d.el === asset.department}>
                        {trData(d.el)}
                        {d.el === asset.department ? ` · ${tr('τωρινό')}` : ''}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <p className="asset-manage-follows">
                {tr(
                  'Το τμήμα αλλάζει όταν το {0} δεν βρίσκεται σε διαδικασία αποστείρωσης ή εκτός χρήσης.',
                  asset.barcode,
                )}
              </p>
            )}
          </div>
        )}
        {!followsSet && action !== 'MOVE' && (
          <label className="asset-manage-note">
            <span>{needsNote ? tr('Αιτιολογία (υποχρεωτική)') : tr('Σημείωση (προαιρετική)')}</span>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              rows={3}
              placeholder={
                action === 'LOST'
                  ? tr('Πού και πότε εντοπίστηκε η απώλεια…')
                  : action === 'SERVICE'
                    ? tr('Τι πρόβλημα έχει…')
                    : ''
              }
            />
          </label>
        )}
        <footer>
          <AppButton onClick={onClose}>{tr('Ακύρωση')}</AppButton>
          <AppButton variant="primary" disabled={!ready || followsSet} onClick={confirm}>
            {tr('Καταχώριση')}
          </AppButton>
        </footer>
      </div>
      {colorQuestion.dialog}
    </div>
  );
}
