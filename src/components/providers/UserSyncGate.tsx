"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@convex/_generated/api";
import { PRIMARY_BUTTON_CLASS, SECONDARY_BUTTON_CLASS } from "@/components/ui/formStyles";

/**
 * Creates or refreshes the Convex profile for the signed-in Clerk user, once per
 * user id. If that fails, it shows a recovery screen that offers retry and sign-out,
 * so the user is never stuck with no way out.
 */
export function UserSyncGate({ children }: { children: ReactNode }) {
  const { isSignedIn, userId } = useAuth();
  const { signOut } = useClerk();
  const syncUser = useMutation(api.users.syncCurrentUser);
  const syncedForUserRef = useRef<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const runSync = useCallback(() => {
    if (!userId) return;
    setSyncError(null);
    syncedForUserRef.current = userId;
    syncUser().catch((err) => {
      console.error("Failed to sync Clerk user into Convex:", err);
      syncedForUserRef.current = null;
      setSyncError("Could not connect your neighbor profile. Please retry.");
    });
  }, [userId, syncUser]);

  useEffect(() => {
    if (!isSignedIn || !userId) {
      syncedForUserRef.current = null;
      setSyncError(null);
      return;
    }
    if (syncedForUserRef.current !== userId) {
      runSync();
    }
  }, [isSignedIn, userId, runSync]);

  if (syncError) {
    return (
      <SyncFailed
        message={syncError}
        onRetry={runSync}
        onSignOut={() => void signOut({ redirectUrl: "/" })}
      />
    );
  }

  return <>{children}</>;
}

function SyncFailed({
  message,
  onRetry,
  onSignOut,
}: {
  message: string;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div role="alert" className="max-w-md rounded-xl border border-rose-200 bg-surface p-6 text-center shadow-sm">
        <h1 className="text-base font-semibold text-ink">Profile sync paused</h1>
        <p className="mt-2 text-sm text-ink-muted">{message}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={onRetry} className={PRIMARY_BUTTON_CLASS}>
            Retry sync
          </button>
          <button type="button" onClick={onSignOut} className={SECONDARY_BUTTON_CLASS}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
