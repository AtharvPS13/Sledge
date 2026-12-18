import { Button } from '../components/Button';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { Stamp } from '../components/Stamp';
import { Amount, Body, DateLine, Display, Heading, Secondary } from '../components/Typography';
import type {
  EntryAccountSummary,
  WelcomeIntent,
  WelcomeRoomRole,
  WelcomeRoomSummary,
  WelcomeScreenView,
} from '../contracts/entry';

export interface WelcomeScreenProps {
  view: WelcomeScreenView;
  onIntent?: (intent: WelcomeIntent) => void;
}

const PRIVACY_DISCLOSURES = [
  {
    title: 'Operator processes matches',
    detail:
      'Sledge pairs givers and recipients on its server so rounds stay balanced, and sees match records while running the exchange.',
  },
  {
    title: 'Past givers may remember them',
    detail:
      'Friends who bought or shipped a gift for you in earlier rounds may remember what they sent.',
  },
  {
    title: 'Public receipts cannot be deleted',
    detail:
      'Once a room seals a public postmark receipt, that record stays verifiable and cannot be erased later.',
  },
  {
    title: 'No wallet, address, or phone here',
    detail:
      'Signing in uses your verified inbox only—no crypto wallet, street address book, or phone check is collected on entry.',
  },
] as const;

function formatRoleLabel(role: WelcomeRoomRole, memberAlias?: string): string {
  switch (role) {
    case 'non-playing-host':
      return 'Non-playing host · Organiser only (no seat)';
    case 'playing-host':
      return memberAlias ? `Playing host · Seat: ${memberAlias}` : 'Playing host';
    case 'participant':
      return memberAlias ? `Participant · Seat: ${memberAlias}` : 'Participant';
  }
}

function PrivacyDisclosureList() {
  return (
    <section aria-labelledby="privacy-heading" className="sledge-fold flex flex-col gap-4 p-6">
      <Heading as="h2" id="privacy-heading">
        Before you write a letter
      </Heading>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PRIVACY_DISCLOSURES.map((item) => (
          <li
            key={item.title}
            className="flex flex-col gap-1 rounded-[12px] border border-pine/20 bg-paper p-4"
          >
            <h3 className="text-base leading-6 font-semibold text-pine">{item.title}</h3>
            <Secondary className="text-pine/85">{item.detail}</Secondary>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EntryActionsRow({ onIntent }: { onIntent?: (intent: WelcomeIntent) => void }) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button variant="primary" onClick={() => onIntent?.({ type: 'create-room' })}>
        Start a room
      </Button>
      <Button variant="secondary" onClick={() => onIntent?.({ type: 'use-invite-link' })}>
        Open invite link
      </Button>
      <Button variant="ghost" onClick={() => onIntent?.({ type: 'browse-themes' })}>
        Browse gift themes
      </Button>
    </div>
  );
}

function SignedInHeader({
  account,
  onIntent,
}: {
  account: EntryAccountSummary;
  onIntent?: (intent: WelcomeIntent) => void;
}) {
  return (
    <>
      <span className="min-w-0 truncate px-2 text-sm leading-5 font-medium text-pine/85">
        {account.displayAlias}
      </span>
      <Button variant="ghost" onClick={() => onIntent?.({ type: 'sign-out' })}>
        Sign out
      </Button>
    </>
  );
}

function EmptyInvitationBlock({ onIntent }: { onIntent?: (intent: WelcomeIntent) => void }) {
  return (
    <section aria-labelledby="empty-rooms-heading" className="sledge-fold flex flex-col gap-4 p-6">
      <Heading as="h2" id="empty-rooms-heading">
        No exchange rooms yet
      </Heading>
      <Body measure>
        Start a new winter exchange for friends or family, open an invite link someone sent you, or
        browse gift themes before hosting.
      </Body>
      <Notice tone="info" verb="Ready">
        Your verified inbox is signed in. Nothing is shared with any room until you join or open one.
      </Notice>
      <EntryActionsRow onIntent={onIntent} />
    </section>
  );
}

function RoomSummaryCard({
  room,
  onIntent,
}: {
  room: WelcomeRoomSummary;
  onIntent?: (intent: WelcomeIntent) => void;
}) {
  return (
    <li className="sledge-fold flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Heading as="h2">{room.roomName}</Heading>
          <Secondary className="mt-1 break-words text-pine/85">
            {formatRoleLabel(room.role, room.memberAlias)}
          </Secondary>
        </div>
        <Stamp dateLabel={room.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
      </div>

      <dl className="sledge-perforated grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm leading-5 text-pine/85">Gift budget</dt>
          <dd className="text-base leading-6">
            <Amount amountInr={room.budgetInr} />
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm leading-5 text-pine/85">Send by</dt>
          <dd className="text-base leading-6">
            <DateLine value={room.sendByIso} includeTime />
          </dd>
        </div>
      </dl>

      <Notice tone={room.status.tone} verb={room.status.verb}>
        {room.status.text}
      </Notice>

      <div className="flex flex-wrap gap-3">
        <Button
          variant="primary"
          aria-label={`${room.actionLabel}: ${room.roomName}`}
          onClick={() => onIntent?.({ type: 'open-room', roomId: room.roomId })}
        >
          {room.actionLabel}
        </Button>
      </div>
    </li>
  );
}

function LoadingSkeleton({ skeletonCount = 2 }: { skeletonCount?: number }) {
  const safeCount = Number.isFinite(skeletonCount) ? Math.floor(skeletonCount) : 2;
  const cardCount = Math.min(4, Math.max(1, safeCount));

  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div role="status" aria-live="polite" className="sledge-fold flex min-h-[10rem] flex-col gap-4 p-6">
        <Display>My letters</Display>
        <Secondary className="text-pine/85">Loading your letters…</Secondary>
        <div aria-hidden="true" className="flex flex-wrap gap-3 pt-1">
          <div className="h-12 w-36 max-w-full rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
          <div className="h-12 w-40 max-w-full rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
        </div>
      </div>

      <div aria-hidden="true" className="flex flex-col gap-4">
        {Array.from({ length: cardCount }, (_, index) => (
          <div
            key={index}
            className="sledge-fold flex min-h-[15.5rem] flex-col justify-between gap-4 p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="h-6 w-full max-w-48 rounded-[8px] bg-mist/80 motion-safe:animate-pulse" />
                <div className="h-4 w-full max-w-60 rounded-[8px] bg-mist/60 motion-safe:animate-pulse" />
              </div>
              <div className="h-[104px] w-[104px] shrink-0 rounded-full bg-mist/60 motion-safe:animate-pulse" />
            </div>
            <div className="sledge-perforated grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2">
              <div className="h-10 w-full max-w-28 rounded-[8px] bg-mist/70 motion-safe:animate-pulse" />
              <div className="h-10 w-full max-w-44 rounded-[8px] bg-mist/70 motion-safe:animate-pulse" />
            </div>
            <div className="h-14 w-full rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

function PrivacyAside({ showRecipientRule }: { showRecipientRule: boolean }) {
  return (
    <section aria-labelledby="welcome-aside-heading" className="sledge-fold flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Heading as="h2" id="welcome-aside-heading">
            Post office rules
          </Heading>
          <Secondary className="mt-1 text-pine/85">Privacy and receipts</Secondary>
        </div>
        <Stamp dateLabel="22 DEC" officeLabel="SLEDGE POST" decorative />
      </div>

      <ul className="sledge-perforated flex flex-col gap-2.5 pt-4 text-sm leading-5 text-pine/90">
        {showRecipientRule ? (
          <li>Recipient names stay sealed off this list and only open inside a room letter.</li>
        ) : null}
        <li>Operator processes matches on the server.</li>
        <li>Past givers may remember gifts they sent in earlier rounds.</li>
        <li>Public postmark receipts cannot be deleted once sealed.</li>
        <li>No wallet, street address, or phone check is stored here.</li>
      </ul>
    </section>
  );
}

/**
 * Screen 01 — Welcome and My letters entry surface.
 * Loading, error, signed-out, and empty states never render stale room or recipient text.
 */
export function WelcomeScreen({ view, onIntent }: WelcomeScreenProps) {
  switch (view.kind) {
    case 'signed-out':
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="Winter post office"
          headerActions={
            <Button variant="primary" onClick={() => onIntent?.({ type: 'start-sign-in' })}>
              Sign in with verified inbox
            </Button>
          }
          aside={
            <section aria-labelledby="how-it-works-heading" className="sledge-fold flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Heading as="h2" id="how-it-works-heading">
                    How a round works
                  </Heading>
                  <Secondary className="mt-1 text-pine/85">Three quiet steps</Secondary>
                </div>
                <Stamp dateLabel="22 DEC" officeLabel="SLEDGE POST" />
              </div>

              <ol className="sledge-perforated flex list-decimal flex-col gap-2.5 pt-4 pl-5 text-sm leading-5 text-pine/90">
                <li>Start a room or open a friend’s invite link.</li>
                <li>Write your wish note before the draw locks.</li>
                <li>Send within the INR budget by the IST deadline.</li>
              </ol>
            </section>
          }
        >
          <div className="flex flex-col gap-6">
            <section
              aria-labelledby="welcome-hero-heading"
              className="sledge-fold sledge-landing-texture flex flex-col gap-5 p-6"
            >
              {view.seasonLabel ? (
                <div>
                  <span className="inline-flex rounded-[8px] border border-pine/20 bg-paper px-2.5 py-1 text-sm leading-5 font-medium text-pine">
                    {view.seasonLabel}
                  </span>
                </div>
              ) : null}

              <Display id="welcome-hero-heading">
                Write a letter, draw a friend, keep the postmark
              </Display>

              <Body measure>
                Sledge runs calm Secret Santa gift exchanges with clear INR budgets, IST send-by
                deadlines, and verifiable postmark receipts—without wallets, phone numbers, or
                public wishlists.
              </Body>

              <div className="flex flex-wrap gap-3">
                <Button variant="primary" onClick={() => onIntent?.({ type: 'start-sign-in' })}>
                  Sign in with verified inbox
                </Button>
                <Button variant="secondary" onClick={() => onIntent?.({ type: 'use-invite-link' })}>
                  Open invite link
                </Button>
                <Button variant="ghost" onClick={() => onIntent?.({ type: 'browse-themes' })}>
                  Browse gift themes
                </Button>
              </div>
            </section>

            <PrivacyDisclosureList />
          </div>
        </LetterShell>
      );

    case 'loading':
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="My letters"
          aside={
            <div
              aria-hidden="true"
              className="sledge-fold flex min-h-[14rem] flex-col justify-between gap-4 p-5"
            >
              <div className="h-6 w-36 rounded-[8px] bg-mist/80 motion-safe:animate-pulse" />
              <div className="sledge-perforated flex flex-col gap-2.5 pt-4">
                <div className="h-4 w-full rounded-[8px] bg-mist/70 motion-safe:animate-pulse" />
                <div className="h-4 w-5/6 rounded-[8px] bg-mist/70 motion-safe:animate-pulse" />
                <div className="h-4 w-4/6 rounded-[8px] bg-mist/60 motion-safe:animate-pulse" />
              </div>
            </div>
          }
        >
          <LoadingSkeleton skeletonCount={view.skeletonCount} />
        </LetterShell>
      );

    case 'error':
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="My letters"
          aside={<PrivacyAside showRecipientRule={false} />}
        >
          <section aria-labelledby="welcome-error-heading" className="sledge-fold flex flex-col gap-5 p-6">
            <Display id="welcome-error-heading">{view.headline}</Display>
            <Notice tone="warning" verb="Check">
              {view.message}
            </Notice>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                busy={view.busy}
                busyLabel="Retrying…"
                onClick={() => onIntent?.({ type: 'retry-load' })}
              >
                {view.retryLabel ?? 'Retry loading letters'}
              </Button>
            </div>
          </section>
        </LetterShell>
      );

    case 'returning-empty':
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="My letters"
          headerActions={<SignedInHeader account={view.account} onIntent={onIntent} />}
          aside={<PrivacyAside showRecipientRule={false} />}
        >
          <div className="flex flex-col gap-6">
            <section aria-labelledby="my-letters-heading" className="sledge-fold flex flex-col gap-3 p-6">
              <Display id="my-letters-heading">My letters</Display>
              <Body measure>
                Signed in as <strong className="font-semibold">{view.account.displayAlias}</strong>{' '}
                ({view.account.inboxLabel}).
              </Body>
            </section>

            <EmptyInvitationBlock onIntent={onIntent} />
          </div>
        </LetterShell>
      );

    case 'returning-active':
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="My letters"
          headerActions={<SignedInHeader account={view.account} onIntent={onIntent} />}
          aside={<PrivacyAside showRecipientRule />}
        >
          <div className="flex flex-col gap-6">
            <section aria-labelledby="my-letters-heading" className="sledge-fold flex flex-col gap-4 p-6">
              <Display id="my-letters-heading">My letters</Display>
              <Body measure>
                Signed in as <strong className="font-semibold">{view.account.displayAlias}</strong>{' '}
                ({view.account.inboxLabel}). Open a room to check terms, seal your note, or open
                your assigned letter inside.
              </Body>
              <EntryActionsRow onIntent={onIntent} />
            </section>

            {view.rooms.length === 0 ? (
              <EmptyInvitationBlock onIntent={onIntent} />
            ) : (
              <ul aria-label="Your exchange rooms" className="flex flex-col gap-4">
                {view.rooms.map((room) => (
                  <RoomSummaryCard key={room.roomId} room={room} onIntent={onIntent} />
                ))}
              </ul>
            )}
          </div>
        </LetterShell>
      );
  }
}
