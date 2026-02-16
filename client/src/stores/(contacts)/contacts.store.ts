import type { entities, shared } from "@/generated/client";
import { atom } from "nanostores";

export const $contacts = atom<entities.Customer[]>([]);
export const $contactSearchQuery = atom("");
export const $contactLoading = atom(false);
export const $contactError = atom<string | null>(null);
export const $contactSelected = atom<entities.Customer | null>(null);
export const $contactPagination = atom<shared.PageResponse | null>(null);
