import type { LiveDb } from '@/api/live-catalog';

type Doc = { id: string; data: Record<string, unknown> };
type Filter = { field: string; op: string; value: unknown };

/** An in-memory stand-in for the hosted page database: supports `==` and `array-contains` filters and `limit`. */
export const createFakeLiveDb = (docs: Doc[]): LiveDb & { queries: Filter[][] } => {
  const queries: Filter[][] = [];

  const query = (filters: Filter[], max: number) => ({
    where: (field: string, op: string, value: unknown) => query([...filters, { field, op, value }], max),
    limit: (count: number) => query(filters, count),
    get: async () => {
      queries.push(filters);
      const matches = docs.filter(({ data }) =>
        filters.every(({ field, op, value }) =>
          op === 'array-contains' ? Array.isArray(data[field]) && (data[field] as unknown[]).includes(value) : data[field] === value,
        ),
      );

      return { docs: matches.slice(0, max).map(({ id, data }) => ({ id, data: () => data })) };
    },
  });

  return { collection: () => query([], Number.POSITIVE_INFINITY), queries };
};
