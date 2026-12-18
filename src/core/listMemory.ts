import {useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';

/**
 * Coming back to a list (browser back or "Back to list") finds it as it was left: same filters,
 * same scroll position, and the record last opened from it highlighted.
 */

const STATE_KEY = 'surgitrack.list.state';
const SCROLL_KEY = 'surgitrack.list.scroll';
const VISITED_KEY = 'surgitrack.list.visited';
/** The barcode in the row last opened, for rows that open their record by a click instead of a link. */
const VISITED_CODE_KEY = 'surgitrack.list.visitedCode';
const CODE = /\b[ST]\d{6}\b/;
const DETAIL_PATH = /^\/(sets|tools)\/[^/]+$/;

const read = <T>(key: string): Record<string, T> => {
  try {
    return JSON.parse(sessionStorage.getItem(key) || '{}') as Record<string, T>;
  } catch {
    return {};
  }
};
const write = (key: string, value: unknown) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the list simply starts fresh next time.
  }
};

const PRESET = 'preset';

/**
 * A link that opens a list with exactly these filters (the others cleared), e.g. from a KPI:
 * presetPath('/tools', {usage: 'LOW'}) → "/tools?preset=1&usage=LOW".
 */
export const presetPath = (path: string, filters: Record<string, string> = {}) =>
  `${path}?${new URLSearchParams({[PRESET]: '1', ...filters}).toString()}`;

/** useState that the list keeps while the user opens a record and comes back. */
export function useRememberedState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const {pathname, search} = useLocation();
  const storageKey = `${pathname}|${key}`;
  const [value, setValue] = useState<T>(() => {
    const params = new URLSearchParams(search);
    // Arriving through a preset link: its filters win and every other text filter starts empty.
    if (params.get(PRESET) === '1' && typeof initial === 'string') return (params.get(key) ?? initial) as T;
    const saved = read<T>(STATE_KEY)[storageKey];
    return saved === undefined ? initial : saved;
  });
  useEffect(() => {
    const all = read<unknown>(STATE_KEY);
    all[storageKey] = value;
    write(STATE_KEY, all);
  }, [storageKey, value]);
  return [value, setValue];
}

const scrollables = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>('*')].filter(el => {
    const overflow = getComputedStyle(el).overflowY;
    return (overflow === 'auto' || overflow === 'scroll') && el.scrollHeight > el.clientHeight;
  });
/** A stable name for a scrolling element on a page: its classes plus its position among equals. */
const nameOf = (el: HTMLElement, all: HTMLElement[]) => {
  const same = all.filter(other => other.className === el.className);
  return `${el.className}#${same.indexOf(el)}`;
};

const ROW = 'tr, article, li, [role="row"], .ledger-row, .registry-row, .set-tool-row, .asset-row';
/** A row of a list that opens something when clicked (not a header, not inside a dialog). */
const LIST_ROW = 'tbody tr, [role="row"], .ledger-row, .registry-row, .set-tool-row, .asset-row';

const markRow = (root: Element, row: HTMLElement) => {
  root.querySelectorAll('.row-last-visited').forEach(el => el.classList.remove('row-last-visited'));
  row.classList.add('row-last-visited');
};

/** Mounted once in the app shell around the page content. */
export function useListMemory(contentRef: React.RefObject<HTMLElement>) {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const previous = useRef(path);
  const clicked = useRef<{path: string; code?: string} | null>(null);

  // A preset link has set the page's filters; start at the top and drop the parameters so a
  // later "back" returns to the list as the user leaves it.
  const preset = new URLSearchParams(location.search).get(PRESET) === '1';
  if (preset) {
    const scroll = read<unknown>(SCROLL_KEY);
    const visited = read<unknown>(VISITED_KEY);
    if (path in scroll || path in visited) {
      delete scroll[path];
      delete visited[path];
      write(SCROLL_KEY, scroll);
      write(VISITED_KEY, visited);
      const codes = read<unknown>(VISITED_CODE_KEY);
      delete codes[path];
      write(VISITED_CODE_KEY, codes);
    }
  }
  // The page's own tab stays (the history inside Traceability is its «?tab=history»).
  const tab = new URLSearchParams(location.search).get('tab');
  useEffect(() => {
    if (preset) navigate(tab ? `${path}?${new URLSearchParams({tab}).toString()}` : path, {replace: true});
  }, [preset, path, tab, navigate]);

  // Remember scroll positions as the user scrolls.
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    let frame = 0;
    const onScroll = (event: Event) => {
      const target = event.target as HTMLElement;
      if (!(target instanceof HTMLElement) || !root.contains(target)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const all = read<Record<string, number>>(SCROLL_KEY);
        const positions = all[path] || {};
        positions[nameOf(target, scrollables(root))] = target.scrollTop;
        all[path] = positions;
        write(SCROLL_KEY, all);
      });
    };
    root.addEventListener('scroll', onScroll, true);
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener('scroll', onScroll, true);
    };
  }, [contentRef, path]);

  // A click on a row: remember its barcode (for a row that opens its record by a click), and when it opens a
  // window over the list, mark the row at once so it is still lit when the window closes.
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    let timer = 0;
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.closest('input, select, textarea, label')) return;
      const row = target.closest<HTMLElement>(LIST_ROW);
      if (!row || !root.contains(row) || row.closest('[role="dialog"]')) return;
      clicked.current = {path, code: row.textContent?.match(CODE)?.[0]};
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (row.isConnected && document.querySelector('[aria-modal="true"]')) markRow(root, row);
      }, 150);
    };
    root.addEventListener('click', onClick, true);
    return () => {
      window.clearTimeout(timer);
      root.removeEventListener('click', onClick, true);
    };
  }, [contentRef, path]);

  // Opening a record from a list: remember which one, for that list.
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = path;
    if (from !== path && DETAIL_PATH.test(path)) {
      const visited = read<string>(VISITED_KEY);
      visited[from] = path;
      write(VISITED_KEY, visited);
      const codes = read<string>(VISITED_CODE_KEY);
      const code = clicked.current?.path === from ? clicked.current.code : undefined;
      if (code) codes[from] = code;
      else delete codes[from];
      write(VISITED_CODE_KEY, codes);
    }
    clicked.current = null;
  }, [path]);

  // Arriving on a page: put its lists back where they were and mark the record last opened.
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    const positions = read<Record<string, number>>(SCROLL_KEY)[path] || {};
    const visited = read<string>(VISITED_KEY)[path];
    let restored = Object.keys(positions).length === 0;
    let marked = !visited;
    let tries = 0;
    let timer = 0;
    const attempt = () => {
      tries += 1;
      if (!restored) {
        const all = scrollables(root);
        let pending = false;
        for (const [name, top] of Object.entries(positions)) {
          const el = all.find(candidate => nameOf(candidate, all) === name);
          if (!el) {
            pending = true;
            continue;
          }
          el.scrollTop = top;
          if (Math.abs(el.scrollTop - top) > 2 && el.scrollHeight - el.clientHeight < top) pending = true;
        }
        restored = !pending;
      }
      if (!marked) {
        const link = root.querySelector<HTMLElement>(`a[href="#${visited}"]`);
        // A row without a link to the record: the one showing the barcode clicked last.
        const code = link ? undefined : read<string>(VISITED_CODE_KEY)[path];
        const byCode = code
          ? [...root.querySelectorAll<HTMLElement>(LIST_ROW)].find(
              row => !row.closest('[role="dialog"]') && row.textContent?.includes(code),
            )
          : undefined;
        if (link || byCode) {
          const row = byCode || link!.closest<HTMLElement>(ROW) || link!;
          markRow(root, row);
          if (Object.keys(positions).length === 0) row.scrollIntoView({block: 'nearest'});
          marked = true;
        }
      }
      if ((!restored || !marked) && tries < 30) timer = window.setTimeout(attempt, 50);
    };
    timer = window.setTimeout(attempt, 0);
    return () => window.clearTimeout(timer);
  }, [contentRef, path]);
}
