import { cookies } from "next/headers";
import { getCurrentUser, type SessionUser } from "@/lib/auth";

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store", ...headers },
  });
}

/**
 * Rejects cross-origin state-changing requests. Browsers send Origin on POST;
 * non-browser clients without an Origin are allowed through only when they
 * carry the session cookie (checked separately by the route).
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function apiUser(): Promise<SessionUser | null> {
  return getCurrentUser();
}

export async function hasSessionCookie(): Promise<boolean> {
  const store = await cookies();
  return Boolean(store.get("nexora_session")?.value);
}
