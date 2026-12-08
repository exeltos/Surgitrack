import {displayAssetName} from '../../../core/demoNames';
import {useState} from 'react';
import {TriangleAlert, ArrowRight, Layers3, Wrench, PackageOpen, CheckCircle2, Ban, LogOut} from 'lucide-react';
import {tr, trData} from '../../../i18n';
import type {SterilizationPageState} from '../useSterilizationPage';

export default function PrepToolManageModal({s}: {s: SterilizationPageState}) {
  const {
    can,
    canCompose,
    closePrepManage,
    issues,
    openIssueReport,
    openPrepToolAction,
    prepDraft,
    prepManageTool,
    setPrepKeptIssueIds,
    withdrawFromSet,
  } = s;
  // «Out of the Set and go on»: asked where the instrument goes, for repair or out of use for good.
  // Open to everyone who prepares Sets, not only the supervisor: a damaged instrument must not hold the Set up.
  // Service goes with stock.manage, as the database allows that move (the same as a replacement's one to Service).
  const [withdrawing, setWithdrawing] = useState(false);
  const canWithdraw = canCompose || can('sterilization.prepare');
  const canWithdrawToService = canCompose || can('stock.manage');
  const close = () => {
    setWithdrawing(false);
    closePrepManage();
  };
  const openIssues = prepManageTool
    ? issues.filter(i => i.status === 'OPEN' && i.asset.startsWith(prepManageTool.barcode))
    : [];
  return (
    <>
      {prepManageTool && prepDraft && (
        <div className="nested-modal-backdrop" onMouseDown={close}>
          <div className="tool-issue-card prep-manage-card" onMouseDown={e => e.stopPropagation()}>
            <span className="eyebrow">{tr('Διαχείριση εργαλείου')}</span>
            <h3>
              {prepManageTool.barcode} · {displayAssetName(prepManageTool.name)}
            </h3>
            <div className="prep-manage-summary">
              <span>
                {prepManageTool.manufacturer} · {prepManageTool.code}
                {prepManageTool.serialNumber ? ` · S/N ${prepManageTool.serialNumber}` : ''}
              </span>
            </div>
            {((prepManageTool.photos || []).length > 0 ||
              issues.some(i => i.asset.startsWith(prepManageTool.barcode) && i.photos?.length)) && (
              <div className="prep-manage-photos">
                <strong>{tr('Φωτογραφίες & τεκμηρίωση')}</strong>
                <div>
                  {[
                    ...(prepManageTool.photos || []),
                    ...issues.filter(i => i.asset.startsWith(prepManageTool.barcode)).flatMap(i => i.photos || []),
                  ].map(photo => (
                    <img key={photo.id} src={photo.dataUrl} alt={photo.name} />
                  ))}
                </div>
              </div>
            )}
            {issues.filter(i => i.status === 'OPEN' && i.asset.startsWith(prepManageTool.barcode)).length > 0 && (
              <div className="prep-manage-open-issues">
                <strong>{tr('Ανοιχτά προβλήματα')}</strong>
                {issues
                  .filter(i => i.status === 'OPEN' && i.asset.startsWith(prepManageTool.barcode))
                  .map(i => (
                    <div key={i.id}>
                      <TriangleAlert size={13} />
                      <span>
                        <b>{trData(i.type)}</b>
                        <small>{i.note}</small>
                      </span>
                    </div>
                  ))}
              </div>
            )}
            {withdrawing ? (
              <div className="prep-withdraw">
                <strong>{tr('Απόσυρση από το Σετ & συνέχεια')}</strong>
                <p>
                  {tr(
                    'Το εργαλείο βγαίνει από το Σετ, η θέση του καταγράφεται ως αποδεκτή απόκλιση και το Σετ συνεχίζει χωρίς αυτό. Πού πηγαίνει;',
                  )}
                </p>
                <div className="prep-manage-grid">
                  {canWithdrawToService && (
                    <button
                      type="button"
                      onClick={() => {
                        setWithdrawing(false);
                        withdrawFromSet(prepManageTool.id, 'SERVICE');
                      }}
                    >
                      <Wrench size={16} />
                      <span>
                        <b>Service</b>
                        <small>{tr('Για επισκευή· η αναφορά μένει ανοικτή')}</small>
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="prep-withdraw-retire"
                    onClick={() => {
                      setWithdrawing(false);
                      withdrawFromSet(prepManageTool.id, 'RETIRED');
                    }}
                  >
                    <Ban size={16} />
                    <span>
                      <b>{tr('Εκτός χρήσης')}</b>
                      <small>{tr('Κατεστραμμένο, δεν επισκευάζεται· οριστική απόσυρση')}</small>
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {openIssues.length > 0 && (
                  <div className="prep-manage-group">
                    <span className="prep-manage-group-title">{tr('Το Σετ συνεχίζει')}</span>
                    <div className="prep-manage-grid">
                      {prepDraft.kind === 'SET' && canWithdraw && openIssues.length > 0 && (
                        <button type="button" className="prep-withdraw-option" onClick={() => setWithdrawing(true)}>
                          <LogOut size={16} />
                          <span>
                            <b>{tr('Απόσυρση από το Σετ & συνέχεια')}</b>
                            <small>{tr('Δεν αντικαθίσταται τώρα· το Σετ προχωρά χωρίς αυτό')}</small>
                          </span>
                        </button>
                      )}
                      {openIssues.length > 0 && (
                        <button
                          type="button"
                          className="prep-no-action-option"
                          onClick={() => {
                            setPrepKeptIssueIds(current => new Set([...current, ...openIssues.map(i => i.id)]));
                            close();
                          }}
                        >
                          <CheckCircle2 size={16} />
                          <span>
                            <b>{tr('Παραμονή ως έχει')}</b>
                            <small>{tr('Η αναφορά μένει ανοικτή· το εργαλείο ελέγχεται και το Σετ συνεχίζει')}</small>
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
                {prepDraft.kind === 'SET' && canCompose && (
                  <div className="prep-manage-group">
                    <span className="prep-manage-group-title">{tr('Αλλαγή σύνθεσης')}</span>
                    <div className="prep-manage-grid">
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          openPrepToolAction('REPLACE');
                        }}
                      >
                        <ArrowRight size={16} />
                        <span>
                          <b>{tr('Αντικατάσταση')}</b>
                          <small>{tr('Αντικατάσταση με άλλο φυσικό εργαλείο')}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          openPrepToolAction('SERVICE');
                        }}
                      >
                        <Wrench size={16} />
                        <span>
                          <b>Service</b>
                          <small>{tr('Απομάκρυνση για επισκευή / έλεγχο')}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          openPrepToolAction('STOCK');
                        }}
                      >
                        <PackageOpen size={16} />
                        <span>
                          <b>{tr('Απόθεμα')}</b>
                          <small>{tr('Επιστροφή στο κεντρικό Απόθεμα')}</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          close();
                          openPrepToolAction('SET');
                        }}
                      >
                        <Layers3 size={16} />
                        <span>
                          <b>{tr('Άλλο Σετ')}</b>
                          <small>{tr('Μεταφορά σε διαφορετικό Σετ')}</small>
                        </span>
                      </button>
                    </div>
                  </div>
                )}
                <div className="prep-manage-grid prep-manage-report">
                  <button
                    type="button"
                    onClick={() => {
                      const id = prepManageTool.id;
                      close();
                      openIssueReport('TOOL', id, 'Αποστείρωση · σύνθεση & προετοιμασία');
                    }}
                  >
                    <TriangleAlert size={16} />
                    <span>
                      <b>{tr('Αναφορά')}</b>
                      <small>{tr('Βλάβη, φθορά ή άλλη απόκλιση')}</small>
                    </span>
                  </button>
                </div>
              </>
            )}
            {!canCompose && !withdrawing && prepDraft.kind === 'SET' && (
              <p className="prep-supervisor-note">
                {tr('Αντικατάσταση και μεταφορά σε Απόθεμα ή άλλο Σετ κάνει ο Προϊστάμενος Αποστείρωσης.')}
              </p>
            )}
            <div className="modal-actions">
              <button type="button" onClick={withdrawing ? () => setWithdrawing(false) : close}>
                {withdrawing ? tr('Πίσω') : tr('Ακύρωση')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
