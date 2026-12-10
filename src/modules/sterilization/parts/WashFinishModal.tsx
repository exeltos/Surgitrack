import {CheckCircle2, Droplets, TriangleAlert} from 'lucide-react';
import {tr, trData} from '../../../i18n';
import {shortCycleNumber} from '../../../core/cycleNumber';
import type {SterilizationPageState} from '../useSterilizationPage';

/** The end of a washer's cycle: its result (and values) for the items it holds. Pass moves them on, fail keeps them
 *  in the washing stage for a new wash. */
export default function WashFinishModal({s}: {s: SterilizationPageState}) {
  const {
    closeWashFinish,
    completeWashFinish,
    setWashNote,
    setWashResult,
    washFinishId,
    washLoads,
    washNote,
    washResult,
  } = s;
  const load = washLoads.find(x => x.id === washFinishId);
  if (!load) return null;
  const failed = washResult === 'FAIL';
  return (
    <div className="modal-backdrop" onMouseDown={closeWashFinish}>
      <div className="receipt-card-modal workflow-modal wash-finish-modal" onMouseDown={e => e.stopPropagation()}>
        <div className="workflow-modal-head">
          <div className="ster-kind set">
            <Droplets size={20} />
          </div>
          <div className="workflow-modal-title">
            <h2>{tr('Ολοκλήρωση πλύσης')}</h2>
            <p>
              {trData(load.equipment)} · {tr('κύκλος {0}', shortCycleNumber(load.cycleNumber))} · {load.items.length}{' '}
              {tr('αντικείμενα')}
            </p>
          </div>
        </div>
        <div className="workflow-modal-body wash-finish-body">
          <div className="load-indicator-pick" role="group" aria-labelledby="wash-finish-result">
            <span id="wash-finish-result">{tr('Αποτέλεσμα πλύσης')}</span>
            <div className="load-indicator-chips">
              <label>
                <input
                  type="radio"
                  name="wash-finish-result"
                  checked={!failed}
                  onChange={() => setWashResult('PASS')}
                />
                {tr('Επιτυχές')}
              </label>
              <label>
                <input type="radio" name="wash-finish-result" checked={failed} onChange={() => setWashResult('FAIL')} />
                {tr('Αποτυχία')}
              </label>
            </div>
          </div>
          <div className="wash-finish-values cycle-clean-fields">
            <label>
              {tr('Θερμοκρασία (°C)')}
              <input
                inputMode="decimal"
                value={s.loadWashTemp}
                onChange={e => s.setLoadWashTemp(e.target.value)}
                placeholder={tr('προαιρετικό')}
              />
            </label>
            <label>
              {tr('Τιμή A0')}
              <input
                inputMode="decimal"
                value={s.loadWashA0}
                onChange={e => s.setLoadWashA0(e.target.value)}
                placeholder={tr('προαιρετικό')}
              />
            </label>
          </div>
          {failed && (
            <div className="load-device-fail" role="alert">
              <TriangleAlert size={16} />
              {tr('Αποτυχία πλύσης: τα αντικείμενα μένουν στον καθαρισμό για νέα πλύση.')}
            </div>
          )}
          <label className="cycle-note">
            {tr('Παρατήρηση')}
            <textarea value={washNote} onChange={e => setWashNote(e.target.value)} rows={3} />
          </label>
        </div>
        <div className="modal-actions workflow-modal-actions">
          <button onClick={closeWashFinish}>{tr('Ακύρωση')}</button>
          <button className={failed ? 'danger-action primary' : 'primary'} onClick={completeWashFinish}>
            {failed ? <TriangleAlert size={16} /> : <CheckCircle2 size={16} />} {tr('Ολοκλήρωση πλύσης')}
          </button>
        </div>
      </div>
    </div>
  );
}
