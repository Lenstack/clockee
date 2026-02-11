import { persistentAtom } from "@nanostores/persistent";
import { computed } from "nanostores";

export type AuthState = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

export const $auth = persistentAtom<AuthState | null>("auth", null, {
  encode: JSON.stringify,
  decode: JSON.parse,
});

export const $authHydrated = computed($auth, () => true);

export const $isAuthenticated = computed($auth, (auth) =>
  Boolean(auth?.accessToken),
);

export function setAuth(auth: AuthState) {
  $auth.set(auth);
}

export function clearAuth() {
  $auth.set(null);
}
