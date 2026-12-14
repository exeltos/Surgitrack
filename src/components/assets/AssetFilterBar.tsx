import type {ReactNode} from 'react';
import {Search, X} from 'lucide-react';
import {useAppPreferences} from '../../core/AppPreferences';
import FilterMenu, {type SelectFilter} from './FilterMenu';
import {useNarrowScreen} from '../../core/useNarrowScreen';

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  placeholder?: string;
  filters?: SelectFilter[];
  compact?: boolean;
  className?: string;
  onSubmitQuery?: (value: string) => void;
  /** A control of the list's own, after «Φίλτρα» (e.g. grouping). */
  extra?: ReactNode;
};

/** Search box plus one "Filters" button that opens the filter choices, with a count of active ones. */
export default function AssetFilterBar({
  query,
  onQueryChange,
  placeholder,
  filters = [],
  compact = false,
  className = '',
  onSubmitQuery,
  extra,
}: Props) {
  const {lang} = useAppPreferences();
  // On a phone the long hint is cut («Ονομασία, κωδικός ή ba…»): a short one that fits.
  const narrow = useNarrowScreen();
  const L = (el: string, en: string) => (lang === 'el' ? el : en);
  const activeFilters = filters.filter(filter => filter.value !== '').length;
  const active = query.trim() !== '' || activeFilters > 0;
  const clear = () => {
    onQueryChange('');
    filters.forEach(filter => filter.onChange(''));
  };

  return (
    <div className={`asset-filter-bar ${compact ? 'compact' : ''} ${className}`.trim()}>
      <div className="asset-filter-search">
        <Search size={17} />
        <input
          type="search"
          value={query}
          onChange={e => onQueryChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && onSubmitQuery) {
              e.preventDefault();
              onSubmitQuery(query);
            }
          }}
          placeholder={
            narrow
              ? L('Αναζήτηση…', 'Search…')
              : placeholder || L('Αναζήτηση με ονομασία, κωδικό ή barcode…', 'Search by name, code or barcode…')
          }
        />
      </div>
      <FilterMenu filters={filters} />
      {extra}
      {active && (
        <button
          type="button"
          className="asset-filter-clear"
          onClick={clear}
          title={L('Εκκαθάριση αναζήτησης και φίλτρων', 'Clear search and filters')}
          aria-label={L('Εκκαθάριση αναζήτησης και φίλτρων', 'Clear search and filters')}
        >
          <X size={15} />
          <span>{L('Εκκαθάριση', 'Clear')}</span>
        </button>
      )}
    </div>
  );
}
