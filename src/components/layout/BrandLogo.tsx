import { Wrench } from "lucide-react";

export function BrandLogo({ hideTaglineOnMobile = false }: { hideTaglineOnMobile?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-pine text-white shadow-sm">
        <Wrench className="h-4 w-4" aria-hidden="true" />
      </div>
      <div>
        <span className="text-lg font-bold tracking-tight text-ink">
          LendLoop
        </span>
        <p
          className={`${hideTaglineOnMobile ? "hidden sm:block " : ""}text-xs text-ink-muted`}
        >
          Borrow what you need. Lend what you don’t.
        </p>
      </div>
    </div>
  );
}
