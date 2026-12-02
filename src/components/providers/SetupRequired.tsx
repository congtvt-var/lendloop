/** Shown instead of the app when required public environment variables are missing. */
export function SetupRequired() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="max-w-lg rounded-xl border border-amber-200 bg-surface p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-ink">LendLoop Local Setup Required</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Configure <EnvName name="NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" />,{" "}
          <EnvName name="CLERK_SECRET_KEY" />, and <EnvName name="NEXT_PUBLIC_CONVEX_URL" /> in{" "}
          <EnvName name=".env.local" /> (see README.md) and run <EnvName name="npx convex dev" />.
        </p>
      </div>
    </div>
  );
}

function EnvName({ name }: { name: string }) {
  return <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">{name}</code>;
}
