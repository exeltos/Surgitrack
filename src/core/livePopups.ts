import type {UserRole} from '../store/types';
import type {Issue, ProcessLoadRecord, SetAsset, Tool} from '../types/domain';
import type {Dispatch} from './electronicDispatch';
import type {ExpiryEntry} from './sterileExpiry';

/** How many days before its expiry a Set or instrument of the department pops up. */
export const EXPIRY_POPUP_DAYS = 7;

type Text = {el: string; en: string};

/** Something that happened while the person works, shown once as a card in the corner (and kept in the bell). */
export type LivePopup = {
  /** Stays the same while the thing lasts: a key seen before is not shown again. */
  key: string;
  tone: 'ok' | 'warn' | 'danger' | 'info';
  title: Text;
  text: Text;
  /** The screen where it is dealt with. */
  action?: {label: Text; to: string};
  /** Grouped with the other new dispatches of the same department. */
  dispatchFrom?: string;
  kind?: 'SET' | 'TOOL';
  /** Who sent the dispatch. */
  by?: string;
};

export type LivePopupInput = {
  role: UserRole;
  department: string;
  /** The signed-in person's name: what they did themselves is not announced to them. */
  userName: string;
  sets: readonly SetAsset[];
  tools: readonly Tool[];
  /** sterileExpiryList entries, with their expiry state and days left. */
  expiry: readonly ExpiryEntry[];
  issues: readonly Issue[];
  processLoads: readonly ProcessLoadRecord[];
  /** Each item's latest dispatch to Sterilization, by barcode (latestDispatches). */
  dispatches: ReadonlyMap<string, Dispatch>;
  accessRequests: number;
};

const label = (barcode: string, name: string) => `${barcode} · ${name}`;

/** Every popup that applies now, by role; the caller shows only the keys it has not seen before. */
export function livePopups(input: LivePopupInput): LivePopup[] {
  const {role, department, userName, sets, tools, expiry, issues, processLoads, dispatches} = input;
  const assets = [...sets, ...tools.filter(t => t.mode === 'STANDALONE')];
  const kindOf = (a: SetAsset | Tool): 'SET' | 'TOOL' => ('expected' in a ? 'SET' : 'TOOL');
  const out: LivePopup[] = [];

  if (role === 'DEPARTMENT') {
    const own = assets.filter(a => a.department === department);
    for (const a of own.filter(x => x.state === 'READY_FOR_PICKUP'))
      out.push({
        key: `ready:${a.id}`,
        tone: 'ok',
        title: {el: 'Έτοιμο για παραλαβή', en: 'Ready for pickup'},
        text: {
          el: `${label(a.barcode, a.name)}\nΠαραδόθηκε από την Αποστείρωση.`,
          en: `${label(a.barcode, a.name)}\nHanded over by Sterilization.`,
        },
        action: {label: {el: 'Παραλαβή', en: 'Pick up'}, to: '/department'},
      });
    const ownIds = new Set(own.map(a => a.id));
    for (const e of expiry) {
      if (!ownIds.has(e.id) || e.assetState !== 'IN_DEPARTMENT') continue;
      if (e.state === 'EXPIRED')
        out.push({
          key: `expired:${e.id}:${e.sterileUntil}`,
          tone: 'danger',
          title: {el: 'Έληξε η αποστείρωση', en: 'Sterility expired'},
          text: {
            el: `${label(e.barcode, e.name)}\nΜην το χρησιμοποιήσετε· στείλτε το για επαναποστείρωση.`,
            en: `${label(e.barcode, e.name)}\nDo not use it; send it for reprocessing.`,
          },
          action: {label: {el: 'Επαναποστείρωση', en: 'Reprocess'}, to: '/expiry'},
        });
      else if (e.daysLeft >= 0 && e.daysLeft <= EXPIRY_POPUP_DAYS)
        out.push({
          key: `expiring:${e.id}:${e.sterileUntil}`,
          tone: 'warn',
          title:
            e.daysLeft === 0
              ? {el: 'Λήγει σήμερα', en: 'Expires today'}
              : e.daysLeft === 1
                ? {el: 'Λήγει αύριο', en: 'Expires tomorrow'}
                : {el: `Λήγει σε ${e.daysLeft} ημέρες`, en: `Expires in ${e.daysLeft} days`},
          text: {
            el: `${label(e.barcode, e.name)}\nΣτείλτε το για επαναποστείρωση πριν λήξει.`,
            en: `${label(e.barcode, e.name)}\nSend it for reprocessing before it expires.`,
          },
          action: {label: {el: 'Επαναποστείρωση', en: 'Reprocess'}, to: '/expiry'},
        });
    }
    return out;
  }

  if (role === 'STERILIZATION') {
    for (const a of assets.filter(x => x.state === 'PENDING_STERILIZATION')) {
      const d = dispatches.get(a.barcode);
      out.push({
        key: `pending:${a.id}:${d?.at ?? ''}`,
        tone: 'ok',
        title: {el: 'Νέα αποστολή για παραλαβή', en: 'New dispatch to receive'},
        text: {el: label(a.barcode, a.name), en: label(a.barcode, a.name)},
        action: {label: {el: 'Άνοιγμα Παραλαβής', en: 'Open Receipt'}, to: '/sterilization'},
        dispatchFrom: d?.department || a.department,
        kind: kindOf(a),
        ...(d?.by ? {by: d.by} : {}),
      });
    }
    for (const e of expiry.filter(x => x.state === 'EXPIRED' && x.assetState !== 'IN_DEPARTMENT'))
      out.push({
        key: `expired:${e.id}:${e.sterileUntil}`,
        tone: 'warn',
        title: {el: 'Έληξε στην Αποστείρωση', en: 'Expired in Sterilization'},
        text: {el: label(e.barcode, e.name), en: label(e.barcode, e.name)},
        action: {label: {el: 'Άνοιγμα Λήξεων', en: 'Open Expiry'}, to: '/expiry'},
      });
    for (const i of issues.filter(x => x.status === 'OPEN' && x.reportedBy !== userName))
      out.push({
        key: `issue:${i.id}`,
        tone: 'info',
        title: {el: `Νέο πρόβλημα · ${i.type}`, en: `New issue · ${i.type}`},
        text: {
          el: `${i.asset}${i.department ? ` · ${i.department}` : ''}`,
          en: `${i.asset}${i.department ? ` · ${i.department}` : ''}`,
        },
        action: {label: {el: 'Άνοιγμα Εκκρεμοτήτων', en: 'Open Issues'}, to: '/issues'},
      });
  }

  if (role === 'STERILIZATION' || role === 'ADMIN') {
    for (const l of processLoads.filter(x => x.status === 'FAILED'))
      out.push({
        key: `failed:${l.id}`,
        tone: 'danger',
        title: {el: 'Αποτυχία κύκλου', en: 'Cycle failed'},
        text: {
          el: `${l.equipment} · κύκλος ${l.cycleNumber}\n${l.items.length} ${l.items.length === 1 ? 'αντικείμενο' : 'αντικείμενα'} στο φορτίο δεν αποδεσμεύονται.`,
          en: `${l.equipment} · cycle ${l.cycleNumber}\n${l.items.length} ${l.items.length === 1 ? 'item' : 'items'} in the load are not released.`,
        },
        action: {label: {el: 'Άνοιγμα φορτίου', en: 'Open load'}, to: `/traceability?tab=load&load=${l.id}`},
      });
  }

  if (role === 'ADMIN') {
    for (const i of issues.filter(x => x.status === 'OPEN' && x.type === 'Απώλεια' && x.reportedBy !== userName))
      out.push({
        key: `issue:${i.id}`,
        tone: 'danger',
        title: {el: 'Απώλεια', en: 'Loss'},
        text: {
          el: `${i.asset}${i.department ? ` · ${i.department}` : ''}`,
          en: `${i.asset}${i.department ? ` · ${i.department}` : ''}`,
        },
        action: {label: {el: 'Άνοιγμα Εκκρεμοτήτων', en: 'Open Issues'}, to: '/issues'},
      });
    // One key per pending request: a new request adds a key, one answered takes none away from the seen.
    for (let n = 1; n <= input.accessRequests; n++)
      out.push({
        key: `access:${n}`,
        tone: 'info',
        title: {el: 'Νέο αίτημα πρόσβασης', en: 'New access request'},
        text: {
          el: `${input.accessRequests} ${input.accessRequests === 1 ? 'αίτημα περιμένει' : 'αιτήματα περιμένουν'} έγκριση.`,
          en: `${input.accessRequests} ${input.accessRequests === 1 ? 'request awaits' : 'requests await'} approval.`,
        },
        action: {label: {el: 'Άνοιγμα Οργάνωσης', en: 'Open Organization'}, to: '/hospital'},
      });
  }
  return out;
}

/**
 * The new popups as cards to show: one department's new dispatches become one card («2 Σετ, 1 εργαλείο»), the
 * same request counted once; several different things at once become one «N νέες ειδοποιήσεις» card.
 */
export function popupCards(fresh: readonly LivePopup[]): LivePopup[] {
  const cards: LivePopup[] = [];
  const byDepartment = new Map<string, LivePopup[]>();
  for (const p of fresh) {
    if (p.dispatchFrom !== undefined) {
      const list = byDepartment.get(p.dispatchFrom) || [];
      list.push(p);
      byDepartment.set(p.dispatchFrom, list);
    } else if (p.key.startsWith('access:')) {
      if (!cards.some(c => c.key.startsWith('access:'))) cards.push(p);
    } else cards.push(p);
  }
  for (const [dep, list] of byDepartment) {
    const setsN = list.filter(p => p.kind === 'SET').length;
    const toolsN = list.length - setsN;
    const parts = (el: boolean) =>
      [
        setsN ? `${setsN} ${el ? 'Σετ' : setsN === 1 ? 'Set' : 'Sets'}` : '',
        toolsN
          ? `${toolsN} ${el ? (toolsN === 1 ? 'εργαλείο' : 'εργαλεία') : toolsN === 1 ? 'instrument' : 'instruments'}`
          : '',
      ]
        .filter(Boolean)
        .join(', ');
    const by = list.find(p => p.by)?.by;
    cards.unshift({
      ...list[0],
      key: list.map(p => p.key).join('|'),
      text: {
        el: `${dep} · ${list.length === 1 ? list[0].text.el : parts(true)}${by ? `\nΈστειλε: ${by}` : ''}`,
        en: `${dep} · ${list.length === 1 ? list[0].text.en : parts(false)}${by ? `\nSent by: ${by}` : ''}`,
      },
    });
  }
  return cards;
}
