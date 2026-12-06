import type { ActiveTableSession, LocalCartItem } from "./types";

const SESSION_KEY_PREFIX = "swaadsetu_table_session_";
const CART_KEY_PREFIX = "swaadsetu_cart_";

export function loadTableSession(slug: string): ActiveTableSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_KEY_PREFIX}${slug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveTableSession;
    if (!parsed.sessionToken || new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(`${SESSION_KEY_PREFIX}${slug}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveTableSession(slug: string, session: ActiveTableSession): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(`${SESSION_KEY_PREFIX}${slug}`, JSON.stringify(session));
}

export function loadCart(slug: string): LocalCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(`${CART_KEY_PREFIX}${slug}`);
    if (!raw) return [];
    return JSON.parse(raw) as LocalCartItem[];
  } catch {
    return [];
  }
}

export function saveCart(slug: string, items: LocalCartItem[]): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(`${CART_KEY_PREFIX}${slug}`, JSON.stringify(items));
}

export function clearCart(slug: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(`${CART_KEY_PREFIX}${slug}`);
}
