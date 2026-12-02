"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import type { ReactNode } from "react";
import { SetupRequired } from "@/components/providers/SetupRequired";
import { UserSyncGate } from "@/components/providers/UserSyncGate";
import { getConvexClient, isConfiguredEnvValue } from "@/lib/convexClient";

const convexClient = getConvexClient(process.env.NEXT_PUBLIC_CONVEX_URL);

/** Root provider composition: Clerk for identity, Convex for data, then profile sync. */
export function Providers({ children }: { children: ReactNode }) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  if (!isConfiguredEnvValue(clerkKey) || !convexClient) {
    return <SetupRequired />;
  }

  return (
    <ClerkProvider publishableKey={clerkKey}>
      <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
        <UserSyncGate>{children}</UserSyncGate>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
