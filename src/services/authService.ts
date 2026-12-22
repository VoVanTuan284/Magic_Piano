/**
 * Service Adapter for Authentication (Phase 3 ready).
 * Runs gracefully in Guest/Local mode when Supabase environment variables are not yet configured.
 */

export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
  plan: "free" | "pro";
}

export function isCloudAuthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export const authService = {
  isConfigured(): boolean {
    return isCloudAuthConfigured();
  },

  async getCurrentUser(): Promise<AuthUser | null> {
    if (!isCloudAuthConfigured()) {
      return null; // Guest / Local IndexedDB mode
    }
    // Plug in Supabase SSR/client session lookup once credentials are configured
    return null;
  },
};
