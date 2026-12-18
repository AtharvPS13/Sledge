import type { ReactNode } from "react";

export interface LetterShellProps {
  /** Top-right header actions (e.g. "My letters · Sign out"). */
  headerActions?: ReactNode;
  /** Primary letter/form surface (left 2/3 column on desktop, 64ch reading measure). */
  children: ReactNode;
  /** Secondary terms/schedule sidebar (right 1/3 column on desktop). */
  aside?: ReactNode;
  /** Safe-area-aware sticky footer action bar on narrow screens or active decisions. */
  stickyAction?: ReactNode;
  /** Static snowfall dot texture reserved strictly for non-form landing frames (§7). */
  staticLandingTexture?: boolean;
  /** Optional subtitle beside the Sledge wordmark. */
  brandSubtitle?: string;
}

/**
 * Winter post office page shell (§7):
 * - Skip link to #main-content
 * - 1040 px desktop max, 2:1 letter + schedule layout, 64ch reading measure
 * - 320 px+ stacked mobile layout with 16 px gutter and safe-area sticky action bar
 */
export function LetterShell({
  headerActions,
  children,
  aside,
  stickyAction,
  staticLandingTexture = false,
  brandSubtitle,
}: LetterShellProps) {
  return (
    <div
      className={[
        "min-h-dvh flex flex-col bg-paper text-pine",
        staticLandingTexture && "sledge-landing-texture",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <a
        href="#main-content"
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-4 focus-visible:z-50 focus-visible:inline-flex focus-visible:min-h-12 focus-visible:items-center focus-visible:rounded-[12px] focus-visible:bg-pine focus-visible:px-4 focus-visible:py-2 focus-visible:text-paper"
      >
        Skip to main content
      </a>

      <header className="border-b border-pine/20 bg-paper">
        <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span
              translate="no"
              className="inline-flex min-h-10 items-center gap-2 rounded-[12px] bg-pine px-3.5 py-1.5 text-lg font-semibold tracking-tight text-paper"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                width="18"
                height="18"
                fill="none"
              >
                <path
                  d="M2.5 6.5h15v8h-15v-8Zm0 0 7.5 4.8L17.5 6.5"
                  stroke="#F7CB66"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Sledge
            </span>
            {brandSubtitle ? (
              <span className="truncate text-sm leading-5 text-pine/85">
                {brandSubtitle}
              </span>
            ) : null}
          </div>

          {headerActions ? (
            <nav
              aria-label="Letter navigation"
              className="flex flex-wrap items-center gap-2"
            >
              {headerActions}
            </nav>
          ) : null}
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className={[
          "mx-auto w-full max-w-[1040px] flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8",
          stickyAction ? "pb-24 md:pb-8" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {aside ? (
          <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="min-w-0 max-w-[64ch]">{children}</div>
            <aside aria-label="Room terms and schedule" className="min-w-0">
              {aside}
            </aside>
          </div>
        ) : (
          <div className="min-w-0 max-w-[64ch]">{children}</div>
        )}
      </main>

      {stickyAction ? (
        <section
          aria-label="Quick actions"
          className="sticky bottom-0 z-20 border-t-2 border-pine/20 bg-paper px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 md:static"
        >
          <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-3">
            {stickyAction}
          </div>
        </section>
      ) : null}
    </div>
  );
}
