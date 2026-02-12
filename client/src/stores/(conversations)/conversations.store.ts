import type { entities } from "@/generated/client";
import { atom } from "nanostores";

export const $conversations = atom<entities.Conversation[]>([]);
export const $conversationsSearchQuery = atom("");

export const $conversationsLoading = atom(false);
export const $conversationsError = atom<string | null>(null);

export const $conversationSelected = atom<entities.Conversation | null>(null);
