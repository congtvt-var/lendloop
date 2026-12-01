"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";
import { getConvexClient, isConfiguredEnvValue } from "@/lib/convexClient";

function UserSyncGate({ children }: { children: ReactNode }) {
  const { isSignedIn, userId } = useAuth();
  const syncUser = useMutation(api.users.syncCurrentUser);
  const syncedForUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isSignedIn || !userId) {
      syncedForUserRef.current = null;
      return;
    }
    if (syncedForUserRef.current === userId) {
      return;
    }
    syncedForUserRef.current = userId;
    syncUser().catch((err) => {
      console.error("Failed to sync Clerk user into Convex:", err);
      syncedForUserRef.current = null;
    });
  }, [isSignedIn, userId, syncUser]);

  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  const convex = useMemo(() => getConvexClient(convexUrl), [convexUrl]);

  if (!isConfiguredEnvValue(clerkKey) || !convex) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50 p-6">
        <div className="max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-semibold text-zinc-900">
            LendLoop Local Setup Required
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Configure{" "}
            <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
              NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
            </code>
            ,{" "}
            <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
              CLERK_SECRET_KEY
            </code>
            , and{" "}
            <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
              NEXT_PUBLIC_CONVEX_URL
            </code>{" "}
            in{" "}
            <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
              .env.local
            </code>{" "}
            (see{" "}
            <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
              README.md
            </code>
            ) and run{" "}
            <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
              npx convex dev
            </code>
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <ClerkProvider publishableKey={clerkKey}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <UserSyncGate>{children}</UserSyncGate>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
