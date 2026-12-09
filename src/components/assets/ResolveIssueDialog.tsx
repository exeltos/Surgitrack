import {displayAssetName} from '../../core/demoNames';
import {useState} from 'react';
import {CheckCircle2} from 'lucide-react';
import AppButton from '../ui/AppButton';
import {useSurgi} from '../../store/SurgiStore';
import {tr, trData} from '../../i18n';
import type {Issue, SetAsset, Tool} from '../../types/domain';
import {canRetireNow} from '../../core/replacements';

type Outcome = 'IN_USE' | 'RETIRE';

/**
 * Closing a report means a decision: the instrument was checked and stays in use, or it is taken out of use
 * (retired, out of its Set). A Set (a device kept as a Set too) is checked and stays in use, or is taken out of use:
 * it goes to the recycle bin, from where it can come back, and its instruments to the Stock. Nothing is taken out
 * while it is in washing, a sterilizer or on its way.
 */
export default function ResolveIssueDialog({
  issue,
  tool,
  set,
  also = [],
  onClose,
}: {
  issue: Issue;
  /** The instrument the report is about, when it is one. */
  tool?: Tool;
  /** The Set the report is about, when it is one. */
  set?: SetAsset;
  /** The other open reports of the same instrument or Set: one problem, closed together. */
  also?: Issue[];
  onClose: () => void;
}) {
  const {resolveIssues, retireForWear, deleteSet, can, tools} = useSurgi();
  // Taking a Set out of use is for who may remove Sets (the Sterilization supervisor, the administrator).
  const setAllowed = !!set && can('asset.delete');
  // A lost Set stays as it is until it is found: withdrawing it would put its missing instruments in the Stock.
  const setLost = set?.state === 'LOST';
  const retirable = tool ? canRetireNow(tool) : !!set && setAllowed && !setLost && canRetireNow(set);
  const members = set ? tools.filter(t => t.setId === set.id && t.state !== 'RETIRED').length : 0;
  const ids = [issue.id, ...also.map(other => other.id)];
  const [outcome, setOutcome] = useState<Outcome>('IN_USE');
  const [note, setNote] = useState('');
  const confirm = () => {
    if (outcome === 'RETIRE' && tool && retirable) retireForWear(tool.id, note.trim());
    else if (outcome === 'RETIRE' && set && retirable) {
      // Closed as withdrawn («Αποσύρθηκε»), then the Set leaves use for the recycle bin.
      resolveIssues(ids, ['Αποσύρθηκε (Σετ)', note.trim()].filter(Boolean).join(' · '));
      deleteSet(set.id, false);
    } else
      resolveIssues(
        ids,
        [
          tool?.wearCheck ? tr('Έλεγχος στις {0} χρήσεις', tool.uses || 0) : '',
          note.trim() || tr('Ελέγχθηκε · παραμένει σε χρήση'),
        ]
          .filter(Boolean)
          .join(' · '),
      );
    onClose();
  };
  return (
    <div
      className="modal-backdrop confirm-dialog-backdrop"
      onMouseDown={e => e.currentTarget === e.target && onClose()}
    >
      <div className="confirm-dialog resolve-issue-dialog" role="dialog" aria-modal="true">
        <header>
          <div className="confirm-icon">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <h3>{tr('Επίλυση εκκρεμότητας;')}</h3>
            <p>
              {trData(issue.type)} · {displayAssetName(issue.asset)}
            </p>
            {also.length > 0 && (
              <p className="resolve-issue-also">
                {tr('Κλείνουν μαζί και οι υπόλοιπες ανοικτές αναφορές του ({0}).', also.length)}
              </p>
            )}
          </div>
        </header>
        {(tool || set) && (
          <fieldset className="resolve-issue-outcomes">
            <legend>{tr('Τι αποφασίστηκε μετά τον έλεγχο;')}</legend>
            <label>
              <input type="radio" name="outcome" checked={outcome === 'IN_USE'} onChange={() => setOutcome('IN_USE')} />
              <span>
                <b>{tr('Ελέγχθηκε · σε χρήση')}</b>
                <small>
                  {set ? tr('Το Σετ συνεχίζει να χρησιμοποιείται.') : tr('Το εργαλείο συνεχίζει να χρησιμοποιείται.')}
                </small>
              </span>
            </label>
            <label className={retirable ? '' : 'disabled'}>
              <input
                type="radio"
                name="outcome"
                checked={outcome === 'RETIRE'}
                disabled={!retirable}
                onChange={() => setOutcome('RETIRE')}
              />
              <span>
                <b>{tr('Απόσυρση')}</b>
                <small>
                  {set
                    ? !setAllowed
                      ? tr('Μόνο ο Προϊστάμενος Αποστείρωσης ή ο Διαχειριστής.')
                      : setLost
                        ? tr('Όχι όσο το Σετ είναι δηλωμένο ως χαμένο.')
                        : !retirable
                          ? tr('Όχι όσο είναι σε πλύσιμο, συσκευασία, κλίβανο, αναμονή αποδέσμευσης ή καθ’ οδόν.')
                          : members
                            ? tr(
                                'Το Σετ βγαίνει από τη χρήση και πάει στον Κάδο (μπορεί να επανέλθει). Τα {0} εργαλεία του πάνε στο Απόθεμα.',
                                members,
                              )
                            : tr('Το Σετ βγαίνει από τη χρήση και πάει στον Κάδο (μπορεί να επανέλθει).')
                    : retirable
                      ? tr(
                          'Βγαίνει από τη χρήση{0}, με τις χρήσεις του ({1}). Μένει στο ιστορικό.',
                          tool!.setId ? tr(' και από το Σετ του') : '',
                          tool!.uses || 0,
                        )
                      : tr('Όχι όσο είναι σε πλύσιμο, συσκευασία, κλίβανο, αναμονή αποδέσμευσης ή καθ’ οδόν.')}
                </small>
              </span>
            </label>
          </fieldset>
        )}
        <label className="confirm-dialog-type">
          {outcome === 'RETIRE' ? tr('Τι βρέθηκε στον έλεγχο') : tr('Πώς επιλύθηκε (προαιρετικό)')}
          <textarea
            rows={2}
            value={note}
            placeholder={
              outcome === 'RETIRE' ? tr('π.χ. Δεν κόβει, φθαρμένη μόνωση') : tr('π.χ. Ακονίστηκε, κόβει κανονικά')
            }
            onChange={e => setNote(e.target.value)}
          />
        </label>
        <footer>
          <AppButton onClick={onClose}>{tr('Ακύρωση')}</AppButton>
          <AppButton variant={outcome === 'RETIRE' ? 'danger' : 'primary'} onClick={confirm}>
            {outcome === 'RETIRE' ? tr('Απόσυρση') : tr('Επίλυση')}
          </AppButton>
        </footer>
      </div>
    </div>
  );
}
