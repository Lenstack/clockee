import { atom } from "nanostores";

export interface PaginationState {
  page: number;
  limit: number;
  totalRows: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export const createPaginationStore = (initialLimit = 24) => {
  const $pagination = atom<PaginationState>({
    page: 1,
    limit: initialLimit,
    totalRows: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });

  return $pagination;
};
