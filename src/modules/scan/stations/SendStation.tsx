import {displayAssetName} from '../../../core/demoNames';
import {usesThisTime} from '../../../core/usageStatus';
import {usesAreCounted} from '../../../store/helpers';
import {useState} from 'react';
import {useHasModule} from '../../../data/cloud/modulesContext';
import {CheckCheck, ClipboardCheck, Gauge, Send, TriangleAlert} from 'lucide-react';
import type {BarcodeFeedback} from '../../../components/barcode/BarcodeCapture';
import {askConfirm} from '../../../components/ui/confirmService';
import {useLibraries} from '../../../core/LibraryStore';
import {sterilizedOnOf} from '../../../core/sterileExpiry';
import {patientCodeRequired} from '../../../core/patientCode';
import {OPENED_UNUSED} from '../../../core/notUsedReasons';
import {countsAtDepartment} from '../../../core/surgicalCount';
import {tr, trData} from '../../../i18n';
import {useSurgi} from '../../../store/SurgiStore';
import {departmentOf, findScanned, type Scanned} from '../findScanned';
import ScanCamera from '../ScanCamera';
import {DemoWaiting, ScanDone, ScanRefused, ScanScreen} from '../ScanParts';
import {useScanAnswers} from '../useScanAnswers';
import CrossDepartmentReason from '../../sterilization/parts/CrossDepartmentReason';

/**
 * Send to Sterilization from the department, as «Αποστολή προς Αποστείρωση» on the Set's page: scan the Set or
 * instrument, the patient code, the use of limited-use instruments, and in the departments that count (the
 * operating theatre), the instrument count, ticked one by one or scanned, signed with the sending.
 */
export default function SendStation({onStations}: {onStations: () => void}) {
  const {sets, tools, role, currentUser, sendToSterilization, recordCount, circulationAllowed} = useSurgi();
  const {systemSettings, sterilizationWorkflow} = useLibraries();
  // Another department's items: sent with a reason where the hospital allows it (Ρυθμίσεις › Αποστείρωση).
  const otherAllowed = sterilizationWorkflow.receiptPolicy?.allowCrossDepartmentHandover ?? true;
  const [otherReason, setOtherReason] = useState('');
  const withCount = useHasModule('SURGICAL_COUNT');
  const [found, setFound] = useState<Scanned | null>(null);
  const [feedback, setFeedback] = useState<BarcodeFeedback | null>(null);
  const [countFeedback, setCountFeedback] = useState<BarcodeFeedback | null>(null);
  const [sent, setSent] = useState<Scanned | null>(null);
  const [patientCode, setPatientCode] = useState('');
  // Opened by mistake and not used on a patient: back for reprocessing with no patient, no count and no use.
  const [openedUnused, setOpenedUnused] = useState(false);
  const [note, setNote] = useState('');
  const [livesConfirmed, setLivesConfirmed] = useState(false);
  // Limited-use instruments not used this time: sent without losing a use.
  const [unused, setUnused] = useState<Set<string>>(new Set());
  // Instruments used several times in the operation (a clip applier): how many uses, typed in for each.
  const [clips, setClips] = useState<Record<string, string>>({});
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState(false);
  const answers = useScanAnswers(feedback);
  useScanAnswers(countFeedback);

  const refuse = (message: string) => setFeedback({type: 'ERROR', message});
  const scan = (barcode: string) => {
    const item = findScanned(barcode, sets, tools);
    if (!item) return refuse(tr('{0} δεν βρέθηκε στο μητρώο.', barcode));
    const label = `${item.asset.barcode} · ${displayAssetName(item.asset.name)}`;
    const other = role === 'DEPARTMENT' && departmentOf(item, sets) !== currentUser.department;
    if (other && !otherAllowed) return refuse(tr('{0}: ανήκει σε άλλο τμήμα.', label));
    if (item.kind === 'TOOL' && item.asset.setId) {
      const parent = sets.find(set => set.id === item.asset.setId);
      return refuse(tr('{0}: ανήκει στο Σετ {1} · σαρώστε το Σετ.', label, parent?.barcode || ''));
    }
    if (item.asset.state !== 'IN_DEPARTMENT') return refuse(tr('{0}: δεν βρίσκεται στο τμήμα.', label));
    setFeedback(
      other
        ? {
            type: 'WARN',
            message: tr('{0}: ανήκει στο {1} · απαιτείται λόγος.', label, trData(departmentOf(item, sets))),
          }
        : {type: 'OK', message: label},
    );
    setOtherReason('');
    setPatientCode('');
    setOpenedUnused(false);
    setNote('');
    setLivesConfirmed(false);
    setUnused(new Set());
    setClips({});
    setTicked(new Set());
    setBulk(false);
    setFound(item);
  };

  if (sent)
    return (
      <ScanScreen title={tr('Αποστολή')} backLabel={tr('Αρχική')} onBack={onStations}>
        <ScanDone
          title={tr('Εστάλη στην Αποστείρωση')}
          text={`${sent.asset.barcode} · ${displayAssetName(sent.asset.name)}`}
          again={tr('Νέα αποστολή')}
          onAgain={() => {
            setSent(null);
            answers.reset();
          }}
          onStations={onStations}
        />
      </ScanScreen>
    );

  if (!found)
    return (
      <ScanScreen
        title={tr('Αποστολή')}
        subtitle={tr('Σαρώστε το Σετ ή το εργαλείο που φεύγει για την Αποστείρωση.')}
        backLabel={tr('Αρχική')}
        onBack={onStations}
      >
        <ScanCamera onBarcode={scan} feedback={feedback} />
        <ScanRefused messages={answers.refused} />
        <DemoWaiting
          items={[
            ...sets.map(asset => ({...asset, kind: 'SET' as const})),
            ...tools.filter(tool => !tool.setId).map(asset => ({...asset, kind: 'TOOL' as const})),
          ].filter(
            item =>
              item.state === 'IN_DEPARTMENT' && (role !== 'DEPARTMENT' || item.department === currentUser.department),
          )}
          onPick={scan}
        />
      </ScanScreen>
    );

  const {kind, asset} = found;
  const counting =
    !openedUnused &&
    withCount &&
    countsAtDepartment(departmentOf(found, sets), systemSettings.surgicalCountDepartments);
  const members = kind === 'SET' ? tools.filter(t => t.setId === asset.id && t.state !== 'RETIRED') : [found.asset];
  const missing = members.filter(t => !ticked.has(t.id));
  const counted = members.length - missing.length;
  // Limited-use instruments lose one use on every dispatch after a procedure.
  const limited = kind === 'TOOL' ? (usesAreCounted(found.asset) ? [found.asset] : []) : members.filter(usesAreCounted);
  const used = limited.filter(t => !unused.has(t.id));
  const limitedSet = kind === 'SET' && !!found.asset.maxUses;
  const consumesLives = !openedUnused && (used.length > 0 || limitedSet);
  const several = used.filter(t => t.multiUse && t.maxUses);
  const clipsGiven = several.every(t => Number(clips[t.id]) >= 1);
  const usesById = Object.fromEntries(several.map(t => [t.id, usesThisTime(t, Number(clips[t.id]))]));
  // Limited-use instruments sent back unused (no use recorded) were used on no patient: the department's rule
  // does not ask for the code then.
  // A Set may hold instruments without a limit that were used: only a standalone instrument is exempt.
  const sentUnused = kind === 'TOOL' && limited.length > 0 && !consumesLives;
  const needsPatient =
    !openedUnused &&
    (counting || consumesLives || (!sentUnused && patientCodeRequired(departmentOf(found, sets), systemSettings)));
  const itemDepartment = departmentOf(found, sets);
  const other = role === 'DEPARTMENT' && itemDepartment !== currentUser.department;
  const ready =
    (!other || otherReason.trim().length > 0) &&
    (!needsPatient || patientCode.trim().length > 0) &&
    (!consumesLives || livesConfirmed) &&
    clipsGiven &&
    (!counting || counted > 0);

  const tick = (id: string) =>
    setTicked(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const countScan = (barcode: string) => {
    const code = barcode.trim().toUpperCase();
    const tool = members.find(t => t.barcode.toUpperCase() === code);
    if (!tool) {
      setCountFeedback({type: 'ERROR', message: tr('Το {0} δεν ανήκει σε αυτό το Σετ.', code)});
      return;
    }
    setTicked(current => new Set(current).add(tool.id));
    setCountFeedback({
      type: 'OK',
      message: tr('{0} · καταμετρήθηκε', `${tool.barcode} ${displayAssetName(tool.name)}`),
    });
  };
  const allPresent = async () => {
    const sure = await askConfirm({
      title: tr('Πλήρης καταμέτρηση'),
      message: tr('Επιβεβαιώνετε ότι καταμετρήθηκαν και τα {0} εργαλεία;', members.length),
    });
    if (sure === false) return;
    setTicked(new Set(members.map(t => t.id)));
    setBulk(true);
  };
  const send = async () => {
    // Refused before anything is recorded (used up, recalled): the count is not signed for nothing.
    if (!ready || !circulationAllowed(kind, asset.id)) return;
    if (counting) {
      if (
        missing.length &&
        (await askConfirm({
          title: tr('Υπογραφή με έλλειψη'),
          message: tr('Λείπουν {0} εργαλεία. Υπογραφή της καταμέτρησης με έλλειψη;', missing.length),
          confirmLabel: tr('Υπογραφή & ολοκλήρωση'),
          danger: true,
        })) === false
      )
        return;
      const count = recordCount({
        setId: asset.id,
        assetKind: kind,
        patientCode: patientCode.trim(),
        expected: members.length,
        counted,
        result: missing.length ? 'MISSING' : 'OK',
        note: missing.length ? tr('Λείπουν: {0}', missing.map(t => `${t.barcode} ${t.name}`).join(', ')) : '',
        checkedToolIds: [...ticked],
        missing: missing.map(t => t.barcode),
        mode: bulk ? 'BULK' : 'ITEM',
        sterilizedOn: asset.sterileUntil ? sterilizedOnOf(asset) : undefined,
        sterilizedTime: asset.sterileUntil ? asset.sterilizedTime : undefined,
        sterileUntil: asset.sterileUntil,
      });
      if (!count) return;
    }
    if (
      !sendToSterilization(
        kind,
        asset.id,
        openedUnused ? undefined : patientCode.trim() || undefined,
        [
          note.trim(),
          other ? `Αποστολή από χρήστη άλλου τμήματος (${currentUser.department || ''}): ${otherReason.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        [...unused],
        usesById,
        false,
        openedUnused ? OPENED_UNUSED : undefined,
      )
    )
      return;
    setSent(found);
    setFound(null);
  };

  return (
    <ScanScreen
      title={tr('Αποστολή προς Αποστείρωση')}
      subtitle={`${asset.barcode} · ${displayAssetName(asset.name)}`}
      backLabel={tr('Σάρωση')}
      onBack={() => setFound(null)}
      footer={
        <button type="button" className="scan-primary" disabled={!ready} onClick={() => void send()}>
          <Send size={18} /> {counting ? tr('Υπογραφή & αποστολή') : tr('Αποστολή')}
        </button>
      }
    >
      <dl className="scan-summary">
        <div>
          <dt>{tr('Από')}</dt>
          <dd>{trData(departmentOf(found, sets)) || tr('Χωρίς τμήμα')}</dd>
        </div>
        <div>
          <dt>{tr('Προς')}</dt>
          <dd>{tr('Κεντρική Αποστείρωση')}</dd>
        </div>
        <div>
          <dt>{tr('Αποστέλλει')}</dt>
          <dd>{trData(currentUser.name)}</dd>
        </div>
      </dl>
      {other && (
        <div className="identity-mismatch-box">
          <div className="identity-warning">
            <TriangleAlert size={15} />
            <span>
              {tr('Το αντικείμενο ανήκει στο') + ' '}
              <b>{trData(itemDepartment)}</b>
              {tr(', ενώ εσείς ανήκετε στο')} <b>{trData(currentUser.department)}</b>.
            </span>
          </div>
          <CrossDepartmentReason reason={otherReason} onReason={setOtherReason} />
        </div>
      )}
      <label className="scan-field">
        {needsPatient ? tr('Κωδικός ασθενούς · υποχρεωτικός') : tr('Κωδικός ασθενούς · προαιρετικός')}
        <input
          value={openedUnused ? '' : patientCode}
          onChange={e => setPatientCode(e.target.value)}
          placeholder={openedUnused ? tr('Χωρίς ασθενή') : tr('π.χ. PT-2026-00125')}
          autoComplete="off"
          disabled={openedUnused}
        />
      </label>
      <div className="scan-checks">
        <label className={openedUnused ? 'on' : ''}>
          <input type="checkbox" checked={openedUnused} onChange={e => setOpenedUnused(e.target.checked)} />
          <span>
            <b>{tr('Ανοίχθηκε, δεν χρησιμοποιήθηκε')}</b>
            <small>{tr('Επαναποστείρωση χωρίς ασθενή, καταμέτρηση ή χρήση')}</small>
          </span>
        </label>
      </div>
      {counting && (
        <section className="scan-count-form" aria-label={tr('Καταμέτρηση εργαλείων')}>
          <h2 className="scan-section">
            <ClipboardCheck size={17} /> {tr('Καταμέτρηση εργαλείων')}
            <span>
              {counted} / {members.length}
            </span>
          </h2>
          {kind === 'SET' && <ScanCamera onBarcode={countScan} feedback={countFeedback} />}
          {members.length > 1 && (
            <button
              type="button"
              className="scan-secondary"
              disabled={counted === members.length}
              onClick={() => void allPresent()}
            >
              <CheckCheck size={17} /> {tr('Όλα παρόντα')}
            </button>
          )}
          <div className="scan-checks">
            {members.map(tool => (
              <label key={tool.id} className={ticked.has(tool.id) ? 'on' : ''}>
                <input type="checkbox" checked={ticked.has(tool.id)} onChange={() => tick(tool.id)} />
                <span>
                  <b>{displayAssetName(tool.name)}</b>
                  <small className="mono">{tool.barcode}</small>
                </span>
              </label>
            ))}
          </div>
          {counted > 0 && missing.length > 0 && (
            <p className="scan-form-alert">{tr('Λείπουν: {0}', missing.map(t => t.barcode).join(', '))}</p>
          )}
        </section>
      )}
      {!openedUnused && (limited.length > 0 || limitedSet) && (
        <section className="scan-sign" aria-label={tr('Καταγραφή χρήσης')}>
          <h2 className="scan-section">
            <Gauge size={17} /> {tr('Καταγραφή χρήσης')}
          </h2>
          <p className="scan-hint">
            {tr('Ξετσεκάρετε όσα δεν χρησιμοποιήθηκαν: στέλνονται χωρίς να αφαιρεθεί χρήση.')}
          </p>
          <div className="scan-checks">
            {limited.map(tool => {
              const remaining = Math.max(0, (tool.maxUses || 0) - tool.uses);
              const isUsed = !unused.has(tool.id);
              const noLimit = !tool.maxUses;
              const many = isUsed && !!tool.multiUse && !noLimit;
              const typed = Number(clips[tool.id]);
              const take = many ? (typed >= 1 ? usesThisTime(tool, typed) : 0) : 1;
              return (
                <div key={tool.id} className="scan-check-with-clips">
                  <label className={isUsed ? 'on' : ''}>
                    <input
                      type="checkbox"
                      checked={isUsed}
                      onChange={() =>
                        setUnused(current => {
                          const next = new Set(current);
                          if (next.has(tool.id)) next.delete(tool.id);
                          else next.add(tool.id);
                          return next;
                        })
                      }
                      aria-label={tr('Χρησιμοποιήθηκε: {0}', tool.barcode)}
                    />
                    <span>
                      <b>{displayAssetName(tool.name)}</b>
                      <small>
                        {isUsed && noLimit
                          ? `${tr('Χρήσεις')}: ${tool.uses} → ${tool.uses + 1} · ${tr('έλεγχος φθοράς')}`
                          : isUsed
                            ? `${tr('Υπόλοιπο χρήσεων')}: ${remaining} → ${Math.max(0, remaining - take)}${
                                remaining - take <= 0 && (!many || typed >= 1)
                                  ? ` · ${tr('Τελευταία χρήση · θα τεθεί εκτός χρήσης')}`
                                  : ''
                              }`
                            : tr('χωρίς χρήση')}
                      </small>
                    </span>
                  </label>
                  {many && (
                    <div className="scan-clips">
                      <span>{tr('Clips / χρήσεις: {0}', tool.barcode)}</span>
                      <input
                        type="number"
                        min={1}
                        max={remaining || undefined}
                        inputMode="numeric"
                        aria-label={tr('Clips / χρήσεις: {0}', tool.barcode)}
                        value={clips[tool.id] || ''}
                        placeholder={tr('Πόσα χρησιμοποιήθηκαν;')}
                        onChange={e => setClips(c => ({...c, [tool.id]: e.target.value}))}
                      />
                      {typed > remaining && (
                        <small>{tr('Απομένουν μόνο {0} χρήσεις: καταγράφονται {0}.', remaining)}</small>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {consumesLives && (
            <div className="scan-checks">
              <label className={livesConfirmed ? 'on' : ''}>
                <input type="checkbox" checked={livesConfirmed} onChange={e => setLivesConfirmed(e.target.checked)} />
                <span>
                  {several.length
                    ? tr('Επιβεβαιώνω ότι χρησιμοποιήθηκε (καταγράφονται οι χρήσεις που έγραψα)')
                    : tr('Επιβεβαιώνω ότι χρησιμοποιήθηκε (καταγράφεται μία χρήση)')}
                </span>
              </label>
            </div>
          )}
        </section>
      )}
      <label className="scan-field">
        {tr('Παρατήρηση αποστολής')}
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder={tr('Π.χ. ειδική παρατήρηση μεταφοράς ή κατάστασης…')}
        />
      </label>
    </ScanScreen>
  );
}
