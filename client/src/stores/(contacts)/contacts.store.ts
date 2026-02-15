import type { entities } from "@/generated/client";
import { atom } from "nanostores";
import { createPaginationStore } from "@/stores/(pagination)/pagination.store";

export const $contacts = atom<entities.Customer[]>([]);
export const $contactSearchQuery = atom("");
export const $contactsLoading = atom(false);
export const $contactsError = atom<string | null>(null);
export const $contactSelected = atom<entities.Customer | null>(null);

export const $contactsPagination = createPaginationStore(24);
