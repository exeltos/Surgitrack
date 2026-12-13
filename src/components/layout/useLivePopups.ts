import {useEffect, useMemo, useRef, useState} from 'react';
import {useSurgi} from '../../store/SurgiStore';
import {sterileExpiryList} from '../../core/sterileExpiry';
import {latestDispatches} from '../../core/electronicDispatch';
import {livePopups, popupCards, type LivePopup} from '../../core/livePopups';

/** What is already there while the screen loads is the sign-in briefing's, not news: no popup for it. */
const WARM_UP_MS = 6000;
/** A card that is not a danger closes by itself after a while; it stays in the bell. */
const AUTO_CLOSE_MS = 15000;

/**
 * The corner popups: what happens while the person works (a Set ready for pickup, an expiry in 7 days, a new
 * dispatch, a failed cycle…), each shown once. A thing already seen is not shown again while it lasts.
 */
export function useLivePopups(accessRequests: number) {
  const {role, currentUser, sets, tools, issues, processLoads, movements} = useSurgi();
  const day = new Date().toDateString();
  const expiry = useMemo(() => sterileExpiryList(sets, tools, new Date(day)), [sets, tools, day]);
  const dispatches = useMemo(() => latestDispatches(movements), [movements]);
  const all = useMemo(
    () =>
      livePopups({
        role,
        department: currentUser.department,
        userName: currentUser.name,
        sets,
        tools,
        expiry,
        issues,
        processLoads,
        dispatches,
        accessRequests,
      }),
    [
      role,
      currentUser.department,
      currentUser.name,
      sets,
      tools,
      expiry,
      issues,
      processLoads,
      dispatches,
      accessRequests,
    ],
  );
  const seen = useRef(new Set<string>());
  const [warm, setWarm] = useState(false);
  const [cards, setCards] = useState<LivePopup[]>([]);
  useEffect(() => {
    const timer = window.setTimeout(() => setWarm(true), WARM_UP_MS);
    return () => window.clearTimeout(timer);
  }, []);
  // Another role or department (an admin viewing as another): what is there is not news either.
  const who = `${role}|${currentUser.department}`;
  const lastWho = useRef(who);
  useEffect(() => {
    const fresh = all.filter(p => !seen.current.has(p.key));
    fresh.forEach(p => seen.current.add(p.key));
    if (lastWho.current !== who) {
      lastWho.current = who;
      return;
    }
    if (!warm || !fresh.length) return;
    setCards(list => [...list, ...popupCards(fresh)]);
  }, [all, warm, who]);
  // A thing that is over (picked up, received) leaves the seen list: when it comes back it is news again.
  // A card whose thing is over (a Set picked up meanwhile) leaves the corner too.
  useEffect(() => {
    const now = new Set(all.map(p => p.key));
    for (const key of [...seen.current]) if (!now.has(key)) seen.current.delete(key);
    setCards(list => {
      const kept = list.filter(c => c.key.split('|').some(k => now.has(k)));
      return kept.length === list.length ? list : kept;
    });
  }, [all]);
  // A danger (a failed cycle, an expired Set) stays until closed; the rest close by themselves.
  useEffect(() => {
    if (!cards.length || cards.some(c => c.tone === 'danger')) return;
    const timer = window.setTimeout(() => setCards([]), AUTO_CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [cards]);
  return {cards, close: () => setCards([])};
}
