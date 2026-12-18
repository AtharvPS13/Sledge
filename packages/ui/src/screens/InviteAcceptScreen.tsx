import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { CheckboxField, TextField } from '../components/Fields';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { Stamp } from '../components/Stamp';
import { TermsStrip } from '../components/TermsStrip';
import { Body, Display, Heading, Secondary } from '../components/Typography';
import type {
  InviteAcceptIntent,
  InviteAcceptView,
} from '../contracts/rooms';

export interface InviteAcceptScreenProps {
  view: InviteAcceptView;
  onIntent?: (intent: InviteAcceptIntent) => void;
}

const MAX_ALIAS_LENGTH = 32;

const INVITE_PRIVACY_DISCLOSURES = [
  {
    title: 'Operator processes matches',
    detail:
      'Sledge computes Secret Santa pairings on its server so rounds stay balanced and private.',
  },
  {
    title: 'Past givers may remember them',
    detail:
      'Friends who sent you a gift in earlier rounds may remember what they bought or crafted.',
  },
  {
    title: 'Public receipts cannot be deleted',
    detail:
      'If this room records a postmark or devnet memo commitment, that public receipt cannot be erased.',
  },
  {
    title: 'No wallet, address, or phone stored',
    detail:
      'Accepting uses your verified inbox and display alias only—never a crypto wallet, street address, or phone number.',
  },
] as const;

function InviteAside({
  subtitle,
  postmarkDateLabel = 'INVITE',
}: {
  subtitle: string;
  postmarkDateLabel?: string;
}) {
  return (
    <section aria-labelledby="invite-aside-heading" className="sledge-fold flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Heading as="h2" id="invite-aside-heading">
            Post office rules
          </Heading>
          <Secondary className="mt-1 text-pine/85">{subtitle}</Secondary>
        </div>
        <Stamp dateLabel={postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
      </div>

      <ul className="sledge-perforated flex flex-col gap-2.5 pt-4 text-sm leading-5 text-pine/90">
        <li>Your display alias is visible to everyone in the room.</li>
        <li>Wish notes and private vetoes stay hidden from the host and roster.</li>
        <li>Sledge never reveals invite target emails or member lists on blocked links.</li>
      </ul>
    </section>
  );
}

/**
 * Screen 05 — Invite acceptance and safe unavailable/blocked states.
 * Never exposes target email addresses or internal room roster secrets on blocked states.
 */
export function InviteAcceptScreen({ view, onIntent }: InviteAcceptScreenProps) {
  const initialAlias = view.kind === 'offer' ? (view.initialAlias ?? view.signedInAlias) : '';
  const [alias, setAlias] = useState(initialAlias);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const offerInviteId = view.kind === 'offer' ? view.inviteId : undefined;
  const offerInitialAlias =
    view.kind === 'offer' ? (view.initialAlias ?? view.signedInAlias) : '';

  useEffect(() => {
    setAlias(offerInitialAlias);
    setConsentChecked(false);
    setSubmitted(false);
  }, [view.kind, offerInviteId, offerInitialAlias]);

  const headerActions = (
    <Button
      variant="ghost"
      disabled={view.kind === 'offer' ? Boolean(view.busyAction) : Boolean(view.busy)}
      onClick={() => onIntent?.({ type: 'back-to-letters' })}
    >
      Back to My letters
    </Button>
  );

  if (view.kind === 'full-room') {
    return (
      <LetterShell
        brandSubtitle="Invitation"
        headerActions={headerActions}
        aside={<InviteAside subtitle="Room capacity" />}
      >
        <section aria-labelledby="invite-status-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="invite-status-heading">
            {view.roomTitle ? `${view.roomTitle} is full` : 'This room is full'}
          </Display>
          <Notice tone="warning" verb="Full">
            {view.capacitySummary}
          </Notice>
          <Body measure>
            Ask the host if another exchange round opens later, or return to My letters to check
            your other rooms.
          </Body>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              disabled={view.busy}
              onClick={() => onIntent?.({ type: 'back-to-letters' })}
            >
              Back to My letters
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  if (view.kind === 'revoked') {
    return (
      <LetterShell
        brandSubtitle="Invitation"
        headerActions={headerActions}
        aside={<InviteAside subtitle="Link retired" />}
      >
        <section aria-labelledby="invite-status-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="invite-status-heading">This invitation was revoked</Display>
          <Notice tone="hold" verb="Revoked">
            {view.reason}
          </Notice>
          <Body measure>
            Revoked links cannot be reopened. If this was a mistake, ask the room host to send a
            fresh email-bound invitation.
          </Body>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              disabled={view.busy}
              onClick={() => onIntent?.({ type: 'back-to-letters' })}
            >
              Back to My letters
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  if (view.kind === 'unavailable') {
    return (
      <LetterShell
        brandSubtitle="Invitation"
        headerActions={headerActions}
        aside={<InviteAside subtitle="Invite lookup" />}
      >
        <section aria-labelledby="invite-status-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="invite-status-heading">{view.headline}</Display>
          <Notice tone="warning" verb="Unavailable">
            {view.reason}
          </Notice>
          <div className="flex flex-wrap gap-3">
            {view.retryable ? (
              <Button
                variant="primary"
                busy={view.busy}
                busyLabel="Checking invite…"
                onClick={() => onIntent?.({ type: 'retry-invite-load' })}
              >
                Retry loading invite
              </Button>
            ) : null}
            <Button
              variant={view.retryable ? 'secondary' : 'primary'}
              disabled={view.busy}
              onClick={() => onIntent?.({ type: 'back-to-letters' })}
            >
              Back to My letters
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  if (view.kind === 'wrong-inbox') {
    return (
      <LetterShell
        brandSubtitle="Account check"
        headerActions={headerActions}
        aside={<InviteAside subtitle="Inbox protection" />}
      >
        <section aria-labelledby="invite-status-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="invite-status-heading">Wrong inbox for this invite</Display>
          <Notice tone="warning" verb="Check">
            {view.reason}
          </Notice>

          <dl className="sledge-perforated flex flex-col gap-2 pt-4 text-base leading-6">
            <dt className="text-sm leading-5 text-pine/85">Currently signed in as</dt>
            <dd className="font-medium break-words text-pine">{view.signedInInbox}</dd>
          </dl>

          <Body measure>
            Switch to the verified inbox where you received this invite link. Target inbox hints are
            hidden here to protect account privacy.
          </Body>

          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              busy={view.busy}
              busyLabel="Switching account…"
              onClick={() => onIntent?.({ type: 'switch-account' })}
            >
              Switch account
            </Button>
            <Button
              variant="secondary"
              disabled={view.busy}
              onClick={() => onIntent?.({ type: 'back-to-letters' })}
            >
              Back to My letters
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  const trimmedAlias = alias.trim();
  const localAliasError =
    submitted && trimmedAlias.length === 0
      ? 'Enter a display alias up to 32 characters.'
      : trimmedAlias.length > MAX_ALIAS_LENGTH
        ? `Keep your display alias within ${MAX_ALIAS_LENGTH} characters.`
        : undefined;
  const localConsentError =
    submitted && !consentChecked
      ? 'Confirm that you understand the commitment and privacy disclosures.'
      : undefined;

  const aliasError = localAliasError ?? view.aliasError;
  const consentError = localConsentError ?? view.consentError;
  const isBusy = Boolean(view.busyAction);

  const handleAcceptSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    setSubmitted(true);

    if (trimmedAlias.length === 0 || trimmedAlias.length > MAX_ALIAS_LENGTH) {
      formRef.current?.querySelector<HTMLInputElement>('[name="participant-alias"]')?.focus();
      return;
    }
    if (!consentChecked) {
      formRef.current?.querySelector<HTMLInputElement>('[name="accept-consent"]')?.focus();
      return;
    }

    onIntent?.({
      type: 'accept-invite',
      inviteId: view.inviteId,
      roomId: view.roomId,
      displayAlias: trimmedAlias,
      consentAccepted: true,
    });
  };

  return (
    <LetterShell
      brandSubtitle="Room invitation"
      headerActions={headerActions}
      aside={
        <InviteAside
          subtitle="Joining an exchange"
          postmarkDateLabel={view.postmarkDateLabel}
        />
      }
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="invite-offer-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="invite-offer-heading">{view.terms.title}</Display>
              <Secondary className="mt-1 break-words text-pine/85">
                Hosted by <strong className="font-semibold text-pine">{view.inviterAlias}</strong> (
                {view.hostMode === 'playing-host' ? 'playing host' : 'non-playing host'}) ·{' '}
                {view.spotsSummary}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <div className="sledge-perforated pt-4">
            <TermsStrip terms={view.terms} />
          </div>
        </section>

        <section aria-labelledby="invite-privacy-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Heading as="h2" id="invite-privacy-heading">
            Privacy disclosures
          </Heading>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {INVITE_PRIVACY_DISCLOSURES.map((item) => (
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

        <form
          ref={formRef}
          noValidate
          onSubmit={handleAcceptSubmit}
          aria-labelledby="accept-form-heading"
          className="sledge-fold flex flex-col gap-5 p-6"
        >
          <div>
            <Heading as="h2" id="accept-form-heading">
              Accept your seat
            </Heading>
            <Secondary className="mt-1 text-pine/85">
              Joining with verified inbox{' '}
              <strong className="font-semibold text-pine">{view.signedInInbox}</strong>.
            </Secondary>
          </div>

          <TextField
            name="participant-alias"
            label="Your room display alias"
            required
            maxLength={MAX_ALIAS_LENGTH}
            disabled={isBusy}
            value={alias}
            onChange={(event) => setAlias(event.target.value)}
            placeholder="e.g. Cedar Sparrow…"
            audience={{
              audience: 'shared',
              text: 'Shown to everyone in this room once you join.',
            }}
            hint={`${alias.length}/${MAX_ALIAS_LENGTH} characters`}
            error={aliasError}
          />

          <CheckboxField
            name="accept-consent"
            label="I understand my commitment and privacy terms"
            hint="You agree to follow the room budget and IST send-by deadline if the draw completes."
            required
            disabled={isBusy}
            checked={consentChecked}
            onChange={(event) => setConsentChecked(event.target.checked)}
            error={consentError}
          />

          <div className="flex flex-wrap gap-3">
            <Button
              type="submit"
              variant="primary"
              disabled={isBusy && view.busyAction !== 'accepting'}
              busy={view.busyAction === 'accepting'}
              busyLabel="Accepting invitation…"
            >
              Accept invitation
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={isBusy && view.busyAction !== 'declining'}
              busy={view.busyAction === 'declining'}
              busyLabel="Declining…"
              onClick={() =>
                onIntent?.({
                  type: 'decline-invite',
                  inviteId: view.inviteId,
                  roomId: view.roomId,
                })
              }
            >
              Decline
            </Button>
          </div>
        </form>
      </div>
    </LetterShell>
  );
}
