import type { entities } from "@/generated/client";
import { atom } from "nanostores";

export const $contacts = atom<entities.Customer[]>([]);
export const $contactsSearchQuery = atom("");

export const $contactsLoading = atom(false);
export const $contactsError = atom<string | null>(null);

export const $contactSelected = atom<entities.Customer | null>(null);
