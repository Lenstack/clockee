import type { entities } from "@/generated/client";
import { atom } from "nanostores";

export const $members = atom<entities.Member[]>([]);
export const $invitations = atom<entities.Invitation[]>([]);
export const $membersSearchQuery = atom("");

export const $membersLoading = atom(false);
export const $membersError = atom<string | null>(null);
