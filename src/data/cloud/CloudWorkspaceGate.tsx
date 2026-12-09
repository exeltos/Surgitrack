import {useCallback, useEffect, useState, type ReactNode} from 'react';
import {supabase} from '../../lib/supabase';
import {getRuntimeDataMode} from '../../config/dataMode';
import type {LibraryItem} from '../../core/libraries';
import {
  getCloudOrganizationId,
  loadAppRecords,
  STORE_COLLECTIONS,
  type CloudCollection,
  type CloudRecords,
} from './appRecords';
import {pendingOnto, readCache, setCacheOwner, setRestored, type CachedCollection} from './localCache';
import {setCutoff} from './historyWindow';
import {getRealIdentity, productionOrganizationFor, resolveIdentity} from './identity';
import {translateToEnglish} from '../../core/glossary';
import Spinner from '../../components/ui/Spinner';
import {trialState, type HospitalPlan, type TrialState} from '../../core/trial';
import {loadPlatformContact, type PlatformContact} from './platformContact';
import {TrialContext} from './trialContext';
import {HOSPITAL_CHANGED, ModulesContext, type HospitalChange} from './modulesContext';
import {modulesOf, type HospitalModule} from '../../core/hospitalModules';
import {EvaluationDemoContext, type EvaluationDemo} from './demoContext';
import {formatDate} from '../../core/displayDate';
import DemoRequestDialog from '../../components/demo/DemoRequestDialog';
import {setSampleDataMark} from '../../core/sampleDataMark';
import {setPhotoStorageOrganization} from './photoStorage';
import {setErrorReportingOrganization} from './errorReporting';
import {checkIpAccess, turnedAway} from './ipAccess';
import {PRESENCE_MINUTE, touchPresence} from './presence';

export type CloudWorkspace = {
  organizationId: string;
  organizationName: string;
  records: CloudRecords;
  /** Real hospitals keep their departments in Studio (the departments table): the source of truth. */
  departments?: LibraryItem[];
};

const exitWorkspace = () => {
  sessionStorage.removeItem('surgitrack-data-mode');
  sessionStorage.removeItem('surgitrack-demo-role');
  sessionStorage.removeItem('surgitrack-session-user');
  sessionStorage.removeItem('surgitrack-active-organization');
  sessionStorage.removeItem('surgitrack-view-as');
  window.location.hash = '#/studio';
  window.location.reload();
};

/**
 * Loads the working hospital's records before the stores mount: the demo hospital in Demo,
 * otherwise the user's own hospital (or the one the platform admin picked in the header).
 * Without a session or a hospital the app runs on its local, empty data (Studio only).
 */
/** From how many records the loading screen shows how far it has come. */
const LARGE_LOAD = 2000;

export default function CloudWorkspaceGate({children}: {children: (workspace: CloudWorkspace | null) => ReactNode}) {
  const [workspace, setWorkspace] = useState<CloudWorkspace | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'local' | 'error' | 'locked' | 'network'>('loading');
  const [blockedIp, setBlockedIp] = useState<string>();
  const [trial, setTrial] = useState<TrialState | null>(null);
  const [evaluationDemo, setEvaluationDemo] = useState<EvaluationDemo | null>(null);
  // The modules the platform owner switched on for this hospital (null: the hospital says nothing, all are on).
  const [modules, setModules] = useState<HospitalModule[] | null>(null);
  const [lock, setLock] = useState<{
    hospital: string;
    endsAt?: string;
    evaluation: boolean;
    contact: PlatformContact;
    organizationId: string;
    userId: string;
  }>();
  const [error, setError] = useState('');
  // Records arrived so far while a large hospital opens from the server (for the loading line).
  const [progress, setProgress] = useState<{loaded: number; total: number} | null>(null);
  const lang = localStorage.getItem('surgitrack-lang') === 'en' ? 'en' : 'el';

  const load = useCallback(async () => {
    setStatus('loading');
    setSampleDataMark(false);
    setPhotoStorageOrganization(undefined);
    setErrorReportingOrganization(undefined);
    try {
      const result = await resolveIdentity();
      if (result.status !== 'ok') {
        setStatus('local');
        return;
      }
      const demo = getRuntimeDataMode() === 'DEMO';
      const organizationId = demo ? getCloudOrganizationId() : productionOrganizationFor(result.identity);
      if (!organizationId) {
        setStatus('local');
        return;
      }
      // A hospital that lets people in only from its own networks turns the others away (the database refuses
      // their data too, the hospital's own record included, so this is asked first). The platform owner is never
      // held to it; in LOG mode the call only records the address.
      if (!result.identity.platform && !demo) {
        const access = await checkIpAccess();
        if (turnedAway(access)) {
          setBlockedIp(access?.ip);
          setStatus('network');
          return;
        }
      }
      const orgColumns = 'name,is_demo,evaluation,plan,trial_ends_at';
      let {data: org, error: orgError} = await supabase
        .from('organizations')
        .select(`${orgColumns},modules`)
        .eq('id', organizationId)
        .single();
      // A database without the modules column yet (42703): the hospital opens with every module on.
      if (orgError?.code === '42703')
        ({data: org, error: orgError} = await supabase
          .from('organizations')
          .select(orgColumns)
          .eq('id', organizationId)
          .single());
      if (orgError || !org) throw orgError || new Error('hospital not found');
      // Demo work only ever lands in demo hospitals and real work only in real ones, so a stale
      // tab or a mode switch can never write sample data into a real hospital (or the reverse).
      // A prospect's evaluation Demo is the exception: real accounts work in it, outside Demo mode.
      const evaluation = org.is_demo && !!org.evaluation && !demo;
      if (org.is_demo !== demo && !evaluation)
        throw new Error(
          demo
            ? lang === 'el'
              ? 'Ο οργανισμός δεν είναι Demo νοσοκομείο.'
              : 'This organization is not a Demo hospital.'
            : lang === 'el'
              ? 'Ο οργανισμός είναι Demo νοσοκομείο.'
              : 'This organization is a Demo hospital.',
        );
      const plan = trialState(org.plan as HospitalPlan, org.trial_ends_at || undefined);
      // A trial that has ended locks the hospital for everyone but the platform owner (the
      // database refuses its data too); the owner still gets in, to extend it or switch it.
      if (plan.ended && !result.identity.platform) {
        setLock({
          hospital: org.name,
          endsAt: plan.endsAt,
          evaluation,
          contact: await loadPlatformContact(),
          organizationId,
          userId: result.identity.id,
        });
        setStatus('locked');
        return;
      }
      setSampleDataMark(demo || evaluation);
      setModules(modulesOf((org as {modules?: unknown}).modules) ?? null);
      setTrial(plan.plan === 'TRIAL' ? plan : null);
      setEvaluationDemo(
        evaluation ? {organizationId, hospitalName: org.name, endsAt: org.trial_ends_at || undefined} : null,
      );
      // This device's copy (less than a day old) opens the hospital at once; the sync then fetches only
      // what changed since, and sends what was left unsaved when the page closed.
      const owner = {userId: result.identity.id, organizationId};
      setCacheOwner(owner);
      const collections: CloudCollection[] = [...STORE_COLLECTIONS, 'library'];
      const copy = await readCache(owner, collections);
      // A Demo can be reset (emptied on the server, refilled on the next entry): it always opens from the
      // server, so a copy kept from before the reset never hides that it is empty and needs refilling.
      const fromCopy =
        !demo && !evaluation && collections.every(collection => copy[collection] && !copy[collection]!.expired);
      let records: CloudRecords;
      if (fromCopy) {
        records = Object.fromEntries(collections.map(c => [c, copy[c]!.items])) as unknown as CloudRecords;
        collections.forEach(c => setCutoff(c, copy[c]!.cutoff));
        setRestored(organizationId, copy);
      } else {
        // From the server, with each collection's unsaved changes (kept by the copy) put back on top.
        const since = new Date(Date.now() - 60000).toISOString();
        records = await loadAppRecords(organizationId, {
          onProgress: (loaded, total) => setProgress({loaded, total}),
        });
        const unsaved: Partial<Record<CloudCollection, CachedCollection>> = {};
        for (const collection of collections) {
          const entry = pendingOnto(records[collection], copy[collection], since);
          if (!entry) continue;
          unsaved[collection] = entry;
          records[collection] = entry.items;
        }
        setRestored(organizationId, unsaved);
      }
      // An empty Demo is filled on entry; an evaluation Demo only by the platform owner (Studio fills
      // it before the prospect is invited), so the prospect never records the sample history.
      if ((demo || (evaluation && result.identity.platform)) && !records.library.length) {
        const {seedDemoOrganization} = await import('./demoSeed');
        await seedDemoOrganization(organizationId, {evaluation});
        records = await loadAppRecords(organizationId);
      }
      let departments: LibraryItem[] | undefined;
      if (!demo) {
        const {data: rows, error: departmentsError} = await supabase
          .from('departments')
          .select('id,name,code,active')
          .eq('organization_id', organizationId)
          .order('name');
        if (departmentsError) throw departmentsError;
        departments = rows
          .filter(row => row.active)
          .map(row => ({
            id: row.id,
            code: row.code || undefined,
            el: row.name,
            en: translateToEnglish(row.name) || row.name,
          }));
      }
      setPhotoStorageOrganization(organizationId);
      setErrorReportingOrganization(organizationId);
      setWorkspace({organizationId, organizationName: org.name, records, departments});
      setStatus('ready');
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as {message?: string})?.message || e));
      setStatus('error');
    }
  }, [lang]);

  useEffect(() => {
    void load();
  }, [load]);

  // The owner changed this hospital's name, modules or use from its Settings: the screens follow at once.
  useEffect(() => {
    const changed = (e: Event) => {
      const {name, modules: next, plan, trialEndsAt} = (e as CustomEvent<HospitalChange>).detail;
      setModules(next);
      // Its name too, so what is printed next carries the new one.
      setWorkspace(w => (w ? {...w, organizationName: name} : w));
      const state = trialState(plan, trialEndsAt);
      setTrial(state.plan === 'TRIAL' ? state : null);
    };
    window.addEventListener(HOSPITAL_CHANGED, changed);
    return () => window.removeEventListener(HOSPITAL_CHANGED, changed);
  }, []);

  // A tab left open past the trial's end reloads then, so it locks without waiting for a refresh
  // (and picks up an extension the owner made meanwhile). Timers cap at ~24 days, so a later end
  // only re-arms the timer.
  const [rearm, setRearm] = useState(0);
  useEffect(() => {
    if (!trial?.endsAt || trial.ended) return;
    const left = Date.parse(trial.endsAt) - Date.now() + 1000;
    const cap = 2 ** 31 - 1;
    const timer = window.setTimeout(
      () => (left > cap ? setRearm(n => n + 1) : void load()),
      Math.min(Math.max(left, 0), cap),
    );
    return () => window.clearTimeout(timer);
  }, [trial, load, rearm]);

  // Every minute the app says it is there (the owner sees who is connected); an address the owner blocked is turned away.
  useEffect(() => {
    // The people of a hospital, and the platform owner outside one; nobody not signed in.
    const inside = status === 'ready' && !!workspace;
    if (!(inside || status === 'local') || getRuntimeDataMode() === 'DEMO') return;
    let alive = true;
    const beat = async () => {
      if (!getRealIdentity()?.id) return;
      const answer = await touchPresence();
      if (alive && answer && !answer.allowed) {
        setBlockedIp(answer.ip);
        setStatus('network');
      }
    };
    void beat();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void beat();
    }, PRESENCE_MINUTE);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [status, workspace]);

  if (status === 'local') return <>{children(null)}</>;
  if (status === 'ready' && workspace)
    return (
      <TrialContext.Provider value={trial}>
        <ModulesContext.Provider value={modules}>
          <EvaluationDemoContext.Provider value={evaluationDemo}>{children(workspace)}</EvaluationDemoContext.Provider>
        </ModulesContext.Provider>
      </TrialContext.Provider>
    );
  if (status === 'locked' && lock) return <TrialLocked lang={lang} {...lock} />;
  if (status === 'network') return <NetworkBlocked lang={lang} ip={blockedIp} onRetry={() => void load()} />;
  if (status === 'loading') {
    const loading = lang === 'el' ? 'Φόρτωση δεδομένων…' : 'Loading data…';
    // A large hospital takes a while on a slow line: how far it has come, so it does not look stuck.
    const count = (n: number) => n.toLocaleString(lang === 'el' ? 'el-GR' : 'en-GB');
    const detail =
      progress && progress.total > LARGE_LOAD
        ? `${loading} ${count(progress.loaded)} / ${count(progress.total)} ${lang === 'el' ? 'εγγραφές' : 'records'}`
        : undefined;
    return <Spinner fullScreen label={loading} detail={detail} />;
  }
  return (
    <div className="cloud-gate">
      <>
        <strong>{lang === 'el' ? 'Δεν ήταν δυνατή η φόρτωση των δεδομένων.' : 'The data could not be loaded.'}</strong>
        <small>{error}</small>
        <div>
          <button onClick={() => void load()}>{lang === 'el' ? 'Δοκιμή ξανά' : 'Try again'}</button>
          <button onClick={exitWorkspace}>
            {lang === 'el' ? 'Επιστροφή στη Διαχείριση' : 'Back to platform administration'}
          </button>
        </div>
      </>
    </div>
  );
}

/** What the users of a hospital see once its trial has ended. */
function TrialLocked({
  lang,
  hospital,
  endsAt,
  evaluation,
  contact,
  organizationId,
  userId,
}: {
  lang: 'el' | 'en';
  hospital: string;
  endsAt?: string;
  evaluation: boolean;
  contact: PlatformContact;
  organizationId: string;
  userId: string;
}) {
  const L = (el: string, en: string) => (lang === 'el' ? el : en);
  const [request, setRequest] = useState<'PURCHASE' | 'EXTENSION' | null>(null);
  const date = endsAt ? formatDate(endsAt) : '';
  const signOut = async () => {
    await supabase.auth.signOut();
    sessionStorage.removeItem('surgitrack-active-organization');
    window.location.hash = '#/';
    window.location.reload();
  };
  return (
    <div className="cloud-gate trial-locked" role="alert">
      <strong>
        {evaluation
          ? L('Το Demo αξιολόγησης έληξε', 'The evaluation Demo has ended')
          : L('Η δοκιμαστική περίοδος έληξε', 'The trial period has ended')}
      </strong>
      <p>
        {evaluation
          ? L(
              `Το Demo «${hospital}» έληξε${date ? ` στις ${date}` : ''}. Ευχαριστούμε που δοκιμάσατε το SurgiTrack. Για παράταση ή για να αποκτήσετε την εφαρμογή, επικοινωνήστε μαζί μας.`,
              `The Demo “${hospital}” ended${date ? ` on ${date}` : ''}. Thank you for trying SurgiTrack. For an extension, or to get the application, contact us.`,
            )
          : L(
              `Η δοκιμαστική περίοδος του «${hospital}» έληξε${date ? ` στις ${date}` : ''}. Τα δεδομένα σας είναι ασφαλή και διατηρούνται. Για να συνεχίσετε, επικοινωνήστε με τον διαχειριστή του SurgiTrack.`,
              `The trial period of “${hospital}” ended${date ? ` on ${date}` : ''}. Your data is safe and kept. To continue, contact the SurgiTrack administrator.`,
            )}
      </p>
      {(contact.name || contact.email || contact.phone) && (
        <dl className="trial-contact">
          {contact.name && (
            <>
              <dt>{L('Επικοινωνία', 'Contact')}</dt>
              <dd>{contact.name}</dd>
            </>
          )}
          {contact.email && (
            <>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${contact.email}`}>{contact.email}</a>
              </dd>
            </>
          )}
          {contact.phone && (
            <>
              <dt>{L('Τηλέφωνο', 'Phone')}</dt>
              <dd>
                <a href={`tel:${contact.phone.replace(/\s+/g, '')}`}>{contact.phone}</a>
              </dd>
            </>
          )}
        </dl>
      )}
      <div>
        {evaluation && (
          <>
            <button className="primary" onClick={() => setRequest('PURCHASE')}>
              {L('Θέλω την εφαρμογή', 'I want the application')}
            </button>
            <button onClick={() => setRequest('EXTENSION')}>{L('Ζητώ παράταση', 'Ask for more time')}</button>
          </>
        )}
        <button onClick={() => void signOut()}>{L('Αποσύνδεση', 'Sign out')}</button>
      </div>
      {request && (
        <DemoRequestDialog
          kind={request}
          organizationId={organizationId}
          userId={userId}
          L={L}
          onClose={() => setRequest(null)}
        />
      )}
    </div>
  );
}

/** What a person sees from an address the hospital does not allow. */
function NetworkBlocked({lang, ip, onRetry}: {lang: 'el' | 'en'; ip?: string; onRetry: () => void}) {
  const L = (el: string, en: string) => (lang === 'el' ? el : en);
  const signOut = async () => {
    await supabase.auth.signOut();
    sessionStorage.removeItem('surgitrack-active-organization');
    window.location.hash = '#/';
    window.location.reload();
  };
  return (
    <div className="cloud-gate trial-locked" role="alert">
      <strong>
        {L(
          'Η πρόσβαση επιτρέπεται μόνο από το δίκτυο του νοσοκομείου',
          'Access is allowed only from the hospital network',
        )}
      </strong>
      <p>
        {L(
          'Συνδεθείτε από το δίκτυο ή το Wi-Fi του νοσοκομείου. Αν βρίσκεστε ήδη εκεί και βλέπετε αυτό το μήνυμα (ή η διεύθυνσή σας έχει αποκλειστεί), ενημερώστε τον διαχειριστή του SurgiTrack.',
          'Connect from the hospital network or Wi-Fi. If you are already there and still see this message (or your address has been blocked), tell the SurgiTrack administrator.',
        )}
      </p>
      {ip && (
        <p>
          {L('Η διεύθυνση από την οποία συνδέεστε:', 'The address you are connecting from:')} <b>{ip}</b>
        </p>
      )}
      <div>
        <button className="primary" onClick={onRetry}>
          {L('Δοκιμή ξανά', 'Try again')}
        </button>
        <button onClick={() => void signOut()}>{L('Αποσύνδεση', 'Sign out')}</button>
      </div>
    </div>
  );
}
