export interface PaginationParams {
  limit: number;
  offset: number;
}

export interface PaginationMetadata {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

/**
 * Parses finite bounded limit/offset query parameters safely.
 */
export function parsePaginationQuery(
  searchParams: URLSearchParams,
  options: { defaultLimit?: number; maxLimit?: number } = {}
): PaginationParams {
  const defaultLimit = options.defaultLimit ?? 200;
  const maxLimit = options.maxLimit ?? 500;

  const rawLimit = searchParams.get('limit');
  const rawOffset = searchParams.get('offset');

  const parsedLimit = rawLimit !== null ? parseInt(rawLimit, 10) : defaultLimit;
  const parsedOffset = rawOffset !== null ? parseInt(rawOffset, 10) : 0;

  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(maxLimit, Math.floor(parsedLimit))
    : defaultLimit;

  const offset = Number.isFinite(parsedOffset) && parsedOffset >= 0
    ? Math.floor(parsedOffset)
    : 0;

  return { limit, offset };
}

/**
 * Slices an in-memory collection into a paginated page with metadata.
 */
export function applyPagination<T>(
  items: T[],
  limit: number,
  offset: number
): { items: T[]; pagination: PaginationMetadata } {
  const total = items.length;
  const safeOffset = Math.max(0, Math.min(offset, total));
  const paged = items.slice(safeOffset, safeOffset + limit);
  return {
    items: paged,
    pagination: {
      total,
      limit,
      offset: safeOffset,
      hasMore: safeOffset + paged.length < total,
    },
  };
}
