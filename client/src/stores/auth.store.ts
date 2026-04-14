import type { dto } from "@/generated/client";
import { atom, computed } from "nanostores";

export const $user = atom<dto.MeUser | null>(null);

export const $session = atom<dto.MeSession | null>(null);

export const $tokenExpiresAt = atom<string | null>(null);

export const $isAuthenticated = computed($user, (user) => user !== null);

export const $isLoading = atom<boolean>(true);
