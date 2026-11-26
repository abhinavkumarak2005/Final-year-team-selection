export default function Loading() {
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="sticky top-3 z-40 px-3 sm:px-6">
        <div className="floating-nav mx-auto flex max-w-7xl items-center justify-between gap-4 rounded-[22px] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[var(--surface-muted)] animate-pulse" />
            <div className="space-y-1.5">
              <div className="h-3.5 w-28 rounded-md bg-[var(--surface-muted)] animate-pulse" />
              <div className="hidden sm:block h-2.5 w-44 rounded-md bg-[var(--surface-muted)] animate-pulse" />
            </div>
          </div>
          <div className="h-8 w-24 rounded-full bg-[var(--surface-muted)] animate-pulse" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-10 sm:px-6 sm:pt-8 space-y-8">
        <div className="space-y-3 max-w-2xl pt-2">
          <div className="h-3 w-52 rounded-md bg-[var(--surface-muted)] animate-pulse" />
          <div className="h-9 w-80 max-w-full rounded-lg bg-[var(--surface-muted)] animate-pulse" />
          <div className="h-4 w-full max-w-lg rounded-md bg-[var(--surface-muted)] animate-pulse" />
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="surface-card h-72 rounded-[24px] p-7">
            <div className="h-24 w-32 rounded-2xl bg-[var(--surface-muted)] animate-pulse" />
            <div className="mt-6 h-6 w-40 rounded-md bg-[var(--surface-muted)] animate-pulse" />
            <div className="mt-3 h-4 w-full rounded-md bg-[var(--surface-muted)] animate-pulse" />
          </div>
          <div className="surface-card h-72 rounded-[24px] p-7">
            <div className="h-24 w-32 rounded-2xl bg-[var(--surface-muted)] animate-pulse" />
            <div className="mt-6 h-6 w-48 rounded-md bg-[var(--surface-muted)] animate-pulse" />
            <div className="mt-3 h-4 w-full rounded-md bg-[var(--surface-muted)] animate-pulse" />
          </div>
        </div>
      </main>
    </div>
  );
}
