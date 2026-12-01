"use client";

import { SignedIn, SignedOut } from "@clerk/nextjs";
import { Dashboard } from "@/components/Dashboard";
import { PublicBoard } from "@/components/tools/PublicBoard";

export default function HomePage() {
  return (
    <>
      <SignedOut>
        <PublicBoard />
      </SignedOut>
      <SignedIn>
        <Dashboard />
      </SignedIn>
    </>
  );
}
