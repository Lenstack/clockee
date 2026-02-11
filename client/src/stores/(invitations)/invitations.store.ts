import type { entities } from "@/generated/client";
import { atom } from "nanostores";

export const $invitations = atom<entities.Invitation[]>([]);
export const $invitationsSearchQuery = atom("");

export const $invitationsLoading = atom(false);
export const $invitationsError = atom<string | null>(null);
