import { useFormikContext } from 'formik';
import { type ReactElement, useMemo } from 'react';
import { FormField, PosterPickerInput } from '@/components/form';
import { EmptyShelfIllustration } from '@/components/illustrations/illustrations';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { type CatalogSearchState, usePickerItems } from '@/hooks/use-catalog-search';

type CatalogPickerFieldProps = {
  /** The form field that holds the picked ids. */
  name: string;
  label: string;
  search: Pick<CatalogSearchState, 'catalog' | 'isIdle'>;
  width: number;
  columns: number;
  single?: boolean;
  /** Ids to leave out of the results, such as titles a playlist already has. */
  exclude?: ReadonlySet<string>;
  /** Ids to show but not let anyone pick, with `lockedLabel` on them. */
  locked?: ReadonlySet<string>;
  lockedLabel?: string;
  emptyTitle?: string;
  emptyBody?: string;
};

/**
 * The poster grid under a catalog search, with its waiting, empty and error states. Picked titles
 * stay at the front of the grid while the search changes, so nothing picked goes out of sight.
 */
export const CatalogPickerField = ({
  name,
  label,
  search: { catalog, isIdle },
  width,
  columns,
  single = false,
  exclude,
  locked,
  lockedLabel,
  emptyTitle = 'Nothing matches',
  emptyBody = 'Try other words, or loosen a filter.',
}: CatalogPickerFieldProps): ReactElement => {
  const { values } = useFormikContext<Record<string, unknown>>();
  const raw = values[name];
  const pickedIds = useMemo(() => (Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []), [raw]);
  const results = useMemo(() => {
    const found = isIdle ? [] : (catalog.data?.data ?? []);

    return exclude ? found.filter((item) => !exclude.has(item.id)) : found;
  }, [catalog.data, exclude, isIdle]);
  const items = usePickerItems(results, pickedIds);
  const searched = !isIdle && catalog.isSuccess;

  return (
    <>
      {!isIdle && catalog.isLoading ? <LoadingState label="Searching" /> : null}
      {!isIdle && catalog.isError ? <ErrorState message={catalog.error.message} onRetry={() => void catalog.refetch()} /> : null}
      {isIdle && items.length === 0 ? (
        <EmptyState
          illustration={<EmptyShelfIllustration size={140} />}
          title="Search for a title"
          body="Type at least two letters of a film, show, album or track."
        />
      ) : null}
      {searched && results.length === 0 ? <EmptyState illustration={<EmptyShelfIllustration size={140} />} title={emptyTitle} body={emptyBody} /> : null}
      {items.length > 0 ? <FormField name={name} label={label} input={<PosterPickerInput single={single} items={items} width={width} columns={columns} lockedIds={locked} lockedLabel={lockedLabel} />} /> : null}
    </>
  );
};
