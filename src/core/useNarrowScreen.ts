import {useEffect, useState} from 'react';

const QUERY = '(max-width: 600px)';

/** A phone-width window: short texts where the long ones would be cut. Follows the window as it changes. */
export function useNarrowScreen() {
  const [narrow, setNarrow] = useState(() => !!window.matchMedia?.(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia?.(QUERY);
    if (!media) return;
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return narrow;
}
