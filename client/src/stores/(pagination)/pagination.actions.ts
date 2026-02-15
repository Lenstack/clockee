import type { WritableAtom } from "nanostores";
import type { PaginationState } from "@/stores/(pagination)/pagination.store";

export const createPaginationActions = (
  $pagination: WritableAtom<PaginationState>,
) => {
  const setPagination = (pagination: Partial<PaginationState>) => {
    $pagination.set({ ...$pagination.get(), ...pagination });
  };

  const nextPage = () => {
    const current = $pagination.get();
    if (current.hasNext) {
      $pagination.set({ ...current, page: current.page + 1 });
    }
  };

  const prevPage = () => {
    const current = $pagination.get();
    if (current.hasPrev) {
      $pagination.set({ ...current, page: current.page - 1 });
    }
  };

  const goToPage = (page: number) => {
    const current = $pagination.get();
    if (page >= 1 && page <= current.totalPages) {
      $pagination.set({ ...current, page });
    }
  };

  const setLimit = (limit: number) => {
    $pagination.set({ ...$pagination.get(), limit, page: 1 });
  };

  const reset = (initialLimit = 24) => {
    $pagination.set({
      page: 1,
      limit: initialLimit,
      totalRows: 0,
      totalPages: 0,
      hasNext: false,
      hasPrev: false,
    });
  };

  return {
    setPagination,
    nextPage,
    prevPage,
    goToPage,
    setLimit,
    reset,
  };
};
