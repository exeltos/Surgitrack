import {useState} from 'react';
import {AlertTriangle} from 'lucide-react';
import AppButton from '../../components/ui/AppButton';
import {useUndoneMovements} from '../../components/assets/useUndoneMovements';
import {displayAssetName} from '../../core/demoNames';
import {movementText} from '../../core/movementText';
import {sortableTime} from '../reports/reportsMeta';
import {useSurgi} from '../../store/SurgiStore';
import {tr, trData} from '../../i18n';
import type {SetAsset} from '../../types/domain';

type Choice = 'ADD' | 'REPLACE' | 'KEEP';
const SHOWN = 5;

/**
 * What Sterilization's supervisor and the admin see on opening a Set whose instruments are not what its composition
 * asks for (one retired, deleted, sent to service or taken out with no replacement, or one added over it): what
 * happened, and whether to add an instrument, replace the one that left, or keep the Set as it is.
 */
export default function SetCompositionAlert({
  set,
  held,
  onAdd,
  onClose,
}: {
  set: SetAsset;
  /** How many instruments the Set holds now. */
  held: number;
  /** Opens «Προσθήκη εργαλείων», with a search for the replacement's code or name when given. */
  onAdd: (query?: string) => void;
  onClose: () => void;
}) {
  const {movements, tools, retiredTools, keepSetComposition} = useSurgi();
  const undone = useUndoneMovements();
  const short = set.expected - held;
  const [choice, setChoice] = useState<Choice>(short > 0 ? 'REPLACE' : 'KEEP');
  // What changed in it: instruments that left it (or, over its composition, came in), the newest first.
  const events = movements
    .filter(
      m =>
        !m.undoes &&
        !undone.has(m.id) &&
        !m.asset.startsWith(`${set.barcode} `) &&
        (short > 0 ? m.from.includes(set.barcode) : m.to.includes(set.barcode)),
    )
    .sort((a, b) => sortableTime(b.at) - sortableTime(a.at))
    .slice(0, Math.min(SHOWN, Math.max(1, Math.abs(short))));
  const leftBarcode = short > 0 ? events[0]?.asset.split(' · ')[0] : undefined;
  const left = leftBarcode ? [...tools, ...retiredTools].find(t => t.barcode === leftBarcode) : undefined;
  const replaceQuery = left?.code?.trim() || (events[0] ? events[0].asset.split(' · ').slice(1).join(' · ') : '');
  const go = () => {
    if (choice === 'KEEP') {
      keepSetComposition(set.id);
      onClose();
    } else onAdd(choice === 'REPLACE' ? replaceQuery : undefined);
  };
  return (
    <div className="modal-backdrop confirm-dialog-backdrop">
      <div
        className="confirm-dialog resolve-issue-dialog set-composition-alert"
        role="dialog"
        aria-modal="true"
        aria-labelledby="set-composition-alert-title"
      >
        <header>
          <div className="confirm-icon">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 id="set-composition-alert-title">
              {short === 1
                ? tr('Στο Σετ λείπει 1 εργαλείο')
                : short > 1
                  ? tr('Στο Σετ λείπουν {0} εργαλεία', short)
                  : short === -1
                    ? tr('Το Σετ έχει 1 εργαλείο παραπάνω')
                    : tr('Το Σετ έχει {0} εργαλεία παραπάνω', -short)}
            </h3>
            <p>
              {set.barcode} · {displayAssetName(set.name)} · {held}/{set.expected}
            </p>
          </div>
        </header>
        <div className="set-composition-alert-events">
          <b>{tr('Τι έγινε')}</b>
          {events.length ? (
            <ul>
              {events.map(m => (
                <li key={m.id}>
                  <span>{m.at}</span>
                  <strong>{displayAssetName(m.asset)}</strong>
                  <small>
                    {movementText(m.status)} · {trData(m.from)} → {trData(m.to)}
                    {m.by ? ` · ${m.by}` : ''}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <p>{tr('Δεν βρέθηκε η κίνηση στο ιστορικό· η σύνθεση διαφέρει από τα εργαλεία του Σετ.')}</p>
          )}
        </div>
        <fieldset className="resolve-issue-outcomes">
          <legend>{tr('Τι θέλετε να γίνει;')}</legend>
          {short > 0 && (
            <>
              <label>
                <input
                  type="radio"
                  name="set-composition-choice"
                  checked={choice === 'REPLACE'}
                  onChange={() => setChoice('REPLACE')}
                />
                <span>
                  <b>{tr('Αντικατάσταση')}</b>
                  <small>
                    {replaceQuery
                      ? tr('Ένα ίδιο εργαλείο ({0}) από το απόθεμα ή άλλο Σετ μπαίνει στη θέση του.', replaceQuery)
                      : tr('Ένα ίδιο εργαλείο από το απόθεμα ή άλλο Σετ μπαίνει στη θέση του.')}
                  </small>
                </span>
              </label>
              <label>
                <input
                  type="radio"
                  name="set-composition-choice"
                  checked={choice === 'ADD'}
                  onChange={() => setChoice('ADD')}
                />
                <span>
                  <b>{tr('Προσθήκη εργαλείου')}</b>
                  <small>{tr('Επιλέγετε όποιο εργαλείο θέλετε να μπει στο Σετ.')}</small>
                </span>
              </label>
            </>
          )}
          <label>
            <input
              type="radio"
              name="set-composition-choice"
              checked={choice === 'KEEP'}
              onChange={() => setChoice('KEEP')}
            />
            <span>
              <b>{tr('Παραμονή ως έχει')}</b>
              <small>{tr('Η σύνθεση του Σετ γίνεται {0} εργαλεία, όσα έχει τώρα.', held)}</small>
            </span>
          </label>
        </fieldset>
        <footer>
          <AppButton onClick={onClose}>{tr('Αργότερα')}</AppButton>
          <AppButton variant="primary" onClick={go}>
            {choice === 'KEEP' ? tr('Παραμονή ως έχει') : tr('Συνέχεια')}
          </AppButton>
        </footer>
      </div>
    </div>
  );
}
