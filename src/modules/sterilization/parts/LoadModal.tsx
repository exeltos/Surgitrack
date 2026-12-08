import {displayAssetName} from '../../../core/demoNames';
import AssetTypeIcon from '../../../components/assets/AssetTypeIcon';
import BarcodeCapture from '../../../components/barcode/BarcodeCapture';
import {CheckCircle2, Flame, Hourglass, TriangleAlert, PackageOpen} from 'lucide-react';
import {tr, trData} from '../../../i18n';
import ProgramSelect from './ProgramSelect';
import CycleNumberSelect from './CycleNumberSelect';
import {programsOf} from '../../../core/sterilizerPrograms';
import {useLibraries} from '../../../core/LibraryStore';
import {testsInUse, itemTestsState} from '../../../core/equipmentTests';
import DeviceCyclePicker from '../../devices/DeviceCyclePicker';
import {useHasModule} from '../../../data/cloud/modulesContext';
import {deviceNote} from '../sterilizationTypes';
import type {SterilizationPageState} from '../useSterilizationPage';
import {autoEndAt, autoEnded, openCycleOn} from '../../../core/cycleEnd';
import {useNow} from './simulationClock';
import {shortCycleNumber} from '../../../core/cycleNumber';
import {formatDate} from '../../../core/displayDate';
import {useConfirm} from '../../../components/ui/useConfirm';
import AppButton from '../../../components/ui/AppButton';

/** When a cycle started: the time alone today, the date and time otherwise. */
const sinceText = (at: string) => {
  const today = formatDate(new Date());
  return at.startsWith(today) ? at.slice(today.length).trim() : at;
};

export default function LoadModal({s}: {s: SterilizationPageState}) {
  const {sterilizers, washers} = useLibraries();
  const withDevices = useHasModule('DEVICES');
  const {
    addBarcodeToLoad,
    closeLoad,
    completeLoad,
    loadCandidates,
    loadChemical,
    loadChemicalOn,
    loadBiologicalOn,
    loadCycleNumber,
    loadEquipment,
    loadModal,
    loadNote,
    loadProgram,
    loadScanFeedback,
    loadSelected,
    setLoadChemical,
    setLoadChemicalOn,
    setLoadBiologicalOn,
    setLoadCycleNumber,
    setLoadEquipment,
    setLoadNote,
    setLoadProgram,
    setLoadSelected,
    toggleLoadAsset,
  } = s;
  // The equipment comes from the hospital's list (Studio › Libraries), typed only when the list is empty.
  const equipmentList = loadModal === 'WASHING' ? washers : sterilizers;
  const tested = loadModal === 'WASHING' ? 'WASHER' : 'STERILIZER';
  const [confirm, ask] = useConfirm();
  // One cycle at a time: the sterilizer's cycle still running ends first (one past the end its program sets has
  // ended by itself, and is ended when this load starts).
  const inside = loadModal === 'STERILIZATION' ? openCycleOn(s.processLoads, loadEquipment) : undefined;
  // A timed cycle frees the sterilizer at its end: the clock redraws, so «Έναρξη κύκλου» unlocks then.
  const now = useNow(!!inside && autoEndAt(inside) !== undefined);
  const blocked = !!inside && !autoEnded(inside, now);
  return (
    <>
      {confirm}
      {loadModal && (
        <div className="modal-backdrop" onMouseDown={closeLoad}>
          <div
            className={`receipt-card-modal workflow-modal load-modal ${loadModal === 'WASHING' ? 'washer-load' : 'sterilizer-load'}`}
            onMouseDown={e => e.stopPropagation()}
          >
            <div className="workflow-modal-head">
              <div className="ster-kind set">
                {loadModal === 'WASHING' ? <PackageOpen size={20} /> : <Flame size={20} />}
              </div>
              <div className="workflow-modal-title">
                <h2>{loadModal === 'WASHING' ? tr('Φόρτωση πλυντηρίου') : tr('Φόρτωση κλιβάνου')}</h2>
              </div>
            </div>
            <div className="load-modal-body">
              {withDevices && (
                <DeviceCyclePicker
                  kind={loadModal === 'WASHING' ? 'WASHER' : 'STERILIZER'}
                  equipment={loadEquipment}
                  onPick={(reading, device) => {
                    setLoadEquipment(device.name);
                    setLoadCycleNumber(reading.cycleNumber);
                    if (reading.program) setLoadProgram(reading.program);
                    if (reading.result === 'FAIL') setLoadChemical('FAIL');
                    else if (loadModal === 'WASHING' && reading.result === 'PASS') setLoadChemical('PASS');
                    // Each cycle has its own values: nothing of the previously picked cycle stays.
                    if (loadModal === 'WASHING') {
                      s.setLoadWashTemp(reading.maxTemperature !== undefined ? String(reading.maxTemperature) : '');
                      s.setLoadWashA0('');
                    }
                    setLoadNote(note => note || deviceNote(reading));
                    s.setLoadFromDevice(true);
                  }}
                />
              )}
              <div className="cycle-clean-fields">
                <label>
                  {loadModal === 'WASHING' ? tr('Πλυντήριο-απολυμαντής') : tr('Κλίβανος')}
                  {equipmentList.length ? (
                    <select
                      value={loadEquipment}
                      onChange={e => {
                        setLoadEquipment(e.target.value);
                        // Another sterilizer: its first program.
                        if (loadModal !== 'WASHING')
                          setLoadProgram(programsOf(sterilizers.find(item => item.el === e.target.value))[0]);
                      }}
                    >
                      {equipmentList.map(item => (
                        <option
                          key={item.id}
                          value={item.el}
                          disabled={!!item.outOfService || itemTestsState(item, Date.now(), tested) === 'FAILED'}
                        >
                          {trData(item.el)}
                          {item.outOfService
                            ? ` · ${item.outOfService.reason === 'BREAKDOWN' ? tr('σε βλάβη') : tr('σε συντήρηση')}`
                            : itemTestsState(item, Date.now(), tested) === 'FAILED'
                              ? ` · ${tr('αποτυχημένη δοκιμή')}`
                              : ''}
                        </option>
                      ))}
                      {!equipmentList.some(item => item.el === loadEquipment) && (
                        <option value={loadEquipment}>{trData(loadEquipment)}</option>
                      )}
                    </select>
                  ) : (
                    <input value={loadEquipment} onChange={e => setLoadEquipment(e.target.value)} />
                  )}
                  {testsInUse(equipmentList) &&
                    itemTestsState(
                      equipmentList.find(item => item.el === loadEquipment),
                      Date.now(),
                      tested,
                    ) === 'DUE' && (
                      <small className="load-test-due">
                        <TriangleAlert size={13} aria-hidden="true" />{' '}
                        {loadModal === 'WASHING'
                          ? tr('Εκκρεμεί δοκιμή του πλυντηρίου (Κλίβανοι & Συσκευές).')
                          : tr('Εκκρεμεί δοκιμή του κλιβάνου (Κλίβανοι & Συσκευές).')}
                      </small>
                    )}
                </label>
                {loadModal === 'WASHING' ? (
                  <label>
                    {tr('Αριθμός κύκλου')}
                    <input value={loadCycleNumber} onChange={e => setLoadCycleNumber(e.target.value)} />
                  </label>
                ) : (
                  <CycleNumberSelect
                    sterilizer={sterilizers.find(item => item.el === loadEquipment)}
                    sterilizers={sterilizers}
                    equipment={loadEquipment}
                    loads={s.processLoads}
                    value={loadCycleNumber}
                    onChange={setLoadCycleNumber}
                    fromDevice={s.loadFromDevice}
                  />
                )}
                {loadModal === 'WASHING' ? (
                  <label>
                    {tr('Πρόγραμμα')}
                    <input value={loadProgram} onChange={e => setLoadProgram(e.target.value)} />
                  </label>
                ) : (
                  <ProgramSelect
                    sterilizer={sterilizers.find(item => item.el === loadEquipment)}
                    value={loadProgram}
                    onChange={setLoadProgram}
                  />
                )}
                {loadModal === 'WASHING' && (
                  <>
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
                  </>
                )}
              </div>
              {inside && blocked && (
                <div className="load-cycle-open" role="alert">
                  <Hourglass size={16} aria-hidden="true" />
                  <span>
                    <b>{tr('Ο κλίβανος έχει ακόμα τον κύκλο {0}', shortCycleNumber(inside.cycleNumber))}</b>
                    <small>
                      {inside.program} · {tr('από')} {sinceText(inside.createdAt)} · {trData(inside.createdByName)}.{' '}
                      {tr('Πρώτα τελειώνει αυτός, μετά ξεκινά ο επόμενος.')}
                    </small>
                  </span>
                  <div className="load-cycle-open-actions">
                    <AppButton
                      variant="danger"
                      size="sm"
                      icon={<TriangleAlert size={15} />}
                      onClick={() =>
                        ask({
                          title: tr('Αποτυχία κύκλου;'),
                          message: tr(
                            'Όλο το φορτίο ({0} αντικείμενα) θα επιστρέψει σε επανεπεξεργασία. Η ενέργεια καταγράφεται στο ιστορικό.',
                            inside.items.length,
                          ),
                          confirmLabel: tr('Αποτυχία κύκλου'),
                          danger: true,
                          onConfirm: () => s.finishProcessLoad(inside.id, 'FAILED'),
                        })
                      }
                    >
                      {tr('Αποτυχία κύκλου')}
                    </AppButton>
                    <AppButton
                      variant="primary"
                      size="sm"
                      icon={<CheckCircle2 size={15} />}
                      onClick={() =>
                        ask({
                          title: tr('Τέλος κύκλου;'),
                          message: tr(
                            'Τελείωσε ο κύκλος {0} στο {1}; Το φορτίο ({2} αντικείμενα) πηγαίνει στην αποδέσμευση.',
                            inside.cycleNumber,
                            trData(inside.equipment),
                            inside.items.length,
                          ),
                          confirmLabel: tr('Τέλος κύκλου'),
                          onConfirm: () => s.finishProcessLoad(inside.id, 'PASSED'),
                        })
                      }
                    >
                      {tr('Τέλος κύκλου {0}', shortCycleNumber(inside.cycleNumber))}
                    </AppButton>
                  </div>
                </div>
              )}
              {loadModal === 'STERILIZATION' && loadChemical === 'FAIL' && (
                <div className="load-device-fail" role="alert">
                  <TriangleAlert size={16} />
                  {tr('Η συσκευή δήλωσε αποτυχία κύκλου: το φορτίο θα επιστρέψει σε επανεπεξεργασία.')}
                </div>
              )}
              {loadModal === 'WASHING' && loadChemical === 'FAIL' && (
                <div className="load-device-fail" role="alert">
                  <TriangleAlert size={16} />
                  {tr('Αποτυχία πλύσης: τα αντικείμενα μένουν στον καθαρισμό για νέα πλύση.')}
                </div>
              )}
              {loadModal === 'STERILIZATION' && (
                <BarcodeCapture feedback={loadScanFeedback} onBarcode={addBarcodeToLoad} suggest={loadCandidates} />
              )}
              <section className="load-assets">
                <div className="load-assets-head">
                  <div>
                    <strong>{tr('Περιεχόμενο φορτίου')}</strong>
                    <span>
                      {loadSelected.size} {tr('από') + ' '}
                      {loadCandidates.length} {tr('επιλεγμένα')}
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      setLoadSelected(
                        loadSelected.size === loadCandidates.length
                          ? new Set()
                          : new Set(loadCandidates.map(item => `${item.kind}:${item.id}`)),
                      )
                    }
                  >
                    {loadSelected.size === loadCandidates.length ? tr('Αποεπιλογή όλων') : tr('Επιλογή όλων')}
                  </button>
                </div>
                <div className="load-assets-list">
                  {loadCandidates.map(item => {
                    const key = `${item.kind}:${item.id}`;
                    const selected = loadSelected.has(key);
                    return (
                      <label key={key} className={selected ? 'selected' : ''}>
                        <input type="checkbox" checked={selected} onChange={() => toggleLoadAsset(key)} />
                        <AssetTypeIcon
                          kind={item.kind}
                          maxUses={item.kind === 'TOOL' ? item.maxUses : undefined}
                          wearCheck={item.kind === 'TOOL' ? item.wearCheck : undefined}
                          size={16}
                        />
                        <span>
                          <b>{item.barcode}</b>
                          <strong>{displayAssetName(item.name)}</strong>
                          <small>{trData(item.department) || tr('Χωρίς τμήμα')}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>
              {/* The last things said before completing: the indicators (a sterilizer) or the washing result (a washer), and
                  the note, side by side. */}
              <div className="load-finish-row">
                {loadModal === 'STERILIZATION' && (
                  <div className="load-indicator-pick" role="group" aria-labelledby="load-indicator-title">
                    <span id="load-indicator-title">{tr('Δείκτες στο φορτίο')}</span>
                    <div className="load-indicator-chips">
                      <label>
                        <input
                          type="checkbox"
                          checked={loadChemicalOn}
                          onChange={e => setLoadChemicalOn(e.target.checked)}
                        />
                        {tr('Χημικός')}
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={loadBiologicalOn}
                          onChange={e => setLoadBiologicalOn(e.target.checked)}
                        />
                        {tr('Βιολογικός')}
                      </label>
                    </div>
                  </div>
                )}
                {loadModal === 'WASHING' && (
                  <div className="load-indicator-pick" role="group" aria-labelledby="load-wash-result">
                    <span id="load-wash-result">{tr('Αποτέλεσμα πλύσης')}</span>
                    <div className="load-indicator-chips">
                      <label>
                        <input
                          type="radio"
                          name="load-wash-result"
                          checked={loadChemical !== 'FAIL'}
                          onChange={() => setLoadChemical('PASS')}
                        />
                        {tr('Επιτυχές')}
                      </label>
                      <label>
                        <input
                          type="radio"
                          name="load-wash-result"
                          checked={loadChemical === 'FAIL'}
                          onChange={() => setLoadChemical('FAIL')}
                        />
                        {tr('Αποτυχία')}
                      </label>
                    </div>
                  </div>
                )}
                <label className="cycle-note">
                  {tr('Παρατήρηση φορτίου')}
                  <textarea
                    value={loadNote}
                    onChange={e => setLoadNote(e.target.value)}
                    placeholder={tr('Προαιρετική παρατήρηση / απόκλιση…')}
                  />
                </label>
              </div>
            </div>
            <div className="modal-actions workflow-modal-actions">
              <button onClick={closeLoad}>{tr('Ακύρωση')}</button>
              <button
                className={loadChemical === 'FAIL' ? 'danger-action primary' : 'primary'}
                disabled={
                  blocked ||
                  !loadSelected.size ||
                  !loadEquipment.trim() ||
                  !loadCycleNumber.trim() ||
                  !loadProgram.trim()
                }
                title={blocked ? tr('Πρώτα τελειώνει ο κύκλος που είναι στον κλίβανο.') : undefined}
                onClick={completeLoad}
              >
                {loadChemical === 'FAIL' ? <TriangleAlert size={16} /> : <CheckCircle2 size={16} />}{' '}
                {loadModal === 'STERILIZATION' && !s.loadFromDevice && loadChemical !== 'FAIL'
                  ? tr('Έναρξη κύκλου') + ' · '
                  : tr('Ολοκλήρωση φορτίου') + ' · '}
                {loadSelected.size}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
