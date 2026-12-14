import {useEffect} from 'react';

/** The strips that scroll sideways on a phone (tabs, quick filters, stage steps). */
const STRIPS = [
  '.quick-filters',
  '.name-check-tabs',
  '.asset-side-tabs',
  '.asset-lifecycle-scroll',
  '.department-category-tabs',
  '.reports-catalog-list',
  '.ster-steps',
].join(',');

/**
 * Marks a sideways-scrolling strip that has more to the right (or left) with `scroll-more-right`/`-left`, so its
 * edge fades and says «σύρετε»: a cut-off tab no longer looks like the end of the strip.
 */
export function useScrollHints() {
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      for (const el of document.querySelectorAll<HTMLElement>(STRIPS)) {
        const more = el.scrollWidth - el.clientWidth;
        el.classList.toggle('scroll-more-right', more > 4 && el.scrollLeft < more - 4);
        el.classList.toggle('scroll-more-left', more > 4 && el.scrollLeft > 4);
      }
    };
    const soon = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const observer = new MutationObserver(soon);
    observer.observe(document.body, {childList: true, subtree: true});
    document.addEventListener('scroll', soon, true);
    window.addEventListener('resize', soon);
    soon();
    return () => {
      observer.disconnect();
      document.removeEventListener('scroll', soon, true);
      window.removeEventListener('resize', soon);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
}
