import type { dto } from "@/generated/client";
import { atom, computed } from "nanostores";

export const $user = atom<dto.MeUser | null>(null);
export const $session = atom<dto.MeSession | null>(null);
export const $isLoading = atom<boolean>(true);

export const $tokenExpiresAt = computed($session, (s) => s?.expires_at ?? null);
export const $isAuthenticated = computed($user, (u) => u !== null);
export const $activeOrganizationId = computed(
  $session,
  (s) => s?.active_organization_id ?? null,
);

export function applyAuthResult(
  result: Pick<dto.MeResponse, "user" | "session">,
) {
  $user.set(result.user);
  $session.set(result.session);
}

export function clearAuth() {
  $user.set(null);
  $session.set(null);
}
