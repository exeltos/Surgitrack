import {Bell, CircleCheck, Hourglass, PackageOpen, TriangleAlert, X} from 'lucide-react';
import type {LivePopup} from '../../core/livePopups';

const MAX_LINES = 4;

const icon = (p: LivePopup) =>
  p.tone === 'danger' ? (
    <TriangleAlert size={17} />
  ) : p.tone === 'warn' ? (
    <Hourglass size={17} />
  ) : p.dispatchFrom !== undefined ? (
    <PackageOpen size={17} />
  ) : (
    <CircleCheck size={17} />
  );

/**
 * The corner popup: one new thing with the button to its screen, or several at once as one card that lists them
 * and opens the bell. It does not stop the work: no backdrop, closed with ✕ or «Κλείσιμο».
 */
export default function LivePopupCard({
  cards,
  lang,
  onOpen,
  onClose,
}: {
  cards: readonly LivePopup[];
  lang: 'el' | 'en';
  onOpen: (to: string) => void;
  onClose: () => void;
}) {
  const one = cards.length === 1 ? cards[0] : undefined;
  const tone = one ? one.tone : cards.some(c => c.tone === 'danger') ? 'danger' : 'info';
  const closeLabel = lang === 'el' ? 'Κλείσιμο' : 'Close';
  return (
    <div className={`toast live-popup tone-${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <button type="button" className="live-popup-x" onClick={onClose} aria-label={closeLabel}>
        <X size={16} />
      </button>
      {one ? (
        <>
          <strong>
            {icon(one)} {one.title[lang]}
          </strong>
          <p>{one.text[lang]}</p>
        </>
      ) : (
        <>
          <strong>
            <Bell size={17} /> {lang === 'el' ? `${cards.length} νέες ειδοποιήσεις` : `${cards.length} new notices`}
          </strong>
          <ul>
            {cards.slice(0, MAX_LINES).map(c => (
              <li key={c.key}>
                <span>
                  {c.title[lang]} · {c.text[lang].split('\n')[0]}
                </span>
              </li>
            ))}
            {cards.length > MAX_LINES && (
              <li>
                <span>
                  {lang === 'el' ? `και ${cards.length - MAX_LINES} ακόμη` : `and ${cards.length - MAX_LINES} more`}
                </span>
              </li>
            )}
          </ul>
        </>
      )}
      <div className="live-popup-actions">
        <button type="button" className="ghost" onClick={onClose}>
          {closeLabel}
        </button>
        {one ? (
          one.action && (
            <button type="button" onClick={() => onOpen(one.action!.to)}>
              {one.action.label[lang]}
            </button>
          )
        ) : (
          <button type="button" onClick={() => onOpen('#bell')}>
            {lang === 'el' ? 'Άνοιγμα καμπανακιού' : 'Open the bell'}
          </button>
        )}
      </div>
    </div>
  );
}
