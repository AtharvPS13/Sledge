import { Button } from '../components/Button';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { Stamp } from '../components/Stamp';
import { Body, Display, Heading, Secondary } from '../components/Typography';
import type { SignInRecoveryIntent, SignInRecoveryView } from '../contracts/entry';

export interface SignInRecoveryScreenProps {
  view: SignInRecoveryView;
  onIntent?: (intent: SignInRecoveryIntent) => void;
}

function normalizeNonNegativeInt(value: number, fallback = 0): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

function formatCooldown(totalSeconds: number): string {
  const clamped = normalizeNonNegativeInt(totalSeconds, 0);
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function RecoveryAside() {
  return (
    <section aria-labelledby="recovery-aside-heading" className="sledge-fold flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Heading as="h2" id="recovery-aside-heading">
            Verified inbox rules
          </Heading>
          <Secondary className="mt-1 text-pine/85">Hosted sign-in only</Secondary>
        </div>
        <Stamp dateLabel="INBOX" officeLabel="SLEDGE POST" decorative />
      </div>

      <ul className="sledge-perforated flex flex-col gap-2.5 pt-4 text-sm leading-5 text-pine/90">
        <li>Sledge never collects a password or one-time code on this screen.</li>
        <li>Sign-in links must finish in the same browser session that started them.</li>
        <li>Account mismatches hide unverified target addresses to prevent guessing.</li>
      </ul>
    </section>
  );
}

/**
 * Screen 02 — Verified-inbox handoff and sign-in recovery.
 * Zero Sledge-owned password or OTP inputs and zero runaway timers.
 */
export function SignInRecoveryScreen({ view, onIntent }: SignInRecoveryScreenProps) {
  const headerActions = (
    <Button
      variant="ghost"
      disabled={view.busy}
      onClick={() => onIntent?.({ type: 'back-to-welcome' })}
    >
      Back to welcome
    </Button>
  );

  switch (view.kind) {
    case 'verified-inbox-handoff':
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="Sign in"
          headerActions={headerActions}
          aside={<RecoveryAside />}
        >
          <section aria-labelledby="signin-recovery-heading" className="sledge-fold flex flex-col gap-5 p-6">
            <Display id="signin-recovery-heading">Continue with your verified inbox</Display>

            <Body measure>
              Sledge hands sign-in off to {view.providerLabel}. Sledge never asks for a password or
              one-time verification code inside this app.
            </Body>

            {view.expectedInboxHint ? (
              <Notice tone="info" verb="Inbox">
                Intended inbox: {view.expectedInboxHint}
              </Notice>
            ) : null}

            {view.returnContextLabel ? (
              <Secondary className="text-pine/85">Next: {view.returnContextLabel}</Secondary>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                busy={view.busy}
                busyLabel="Opening verified inbox…"
                onClick={() => onIntent?.({ type: 'continue-verified-inbox' })}
              >
                Continue to verified inbox
              </Button>
              <Button
                variant="secondary"
                disabled={view.busy}
                onClick={() => onIntent?.({ type: 'back-to-welcome' })}
              >
                Back to welcome
              </Button>
            </div>
          </section>
        </LetterShell>
      );

    case 'wrong-inbox':
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="Account check"
          headerActions={headerActions}
          aside={<RecoveryAside />}
        >
          <section aria-labelledby="signin-recovery-heading" className="sledge-fold flex flex-col gap-5 p-6">
            <Display id="signin-recovery-heading">Wrong inbox signed in</Display>

            <Notice tone="warning" verb="Check">
              {view.reason}
            </Notice>

            <dl className="sledge-perforated flex flex-col gap-3 pt-4 text-base leading-6">
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm leading-5 text-pine/85">Currently signed in as</dt>
                <dd className="font-medium break-words">{view.signedInInbox}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm leading-5 text-pine/85">Expected inbox</dt>
                <dd className="break-words text-pine/90">
                  {view.expectedInboxHint
                    ? view.expectedInboxHint
                    : 'Open the invite from the inbox that originally received it.'}
                </dd>
              </div>
            </dl>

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
                onClick={() => onIntent?.({ type: 'back-to-welcome' })}
              >
                Back to welcome
              </Button>
            </div>
          </section>
        </LetterShell>
      );

    case 'quota-cooldown': {
      const remaining = normalizeNonNegativeInt(view.cooldownSecondsRemaining, 0);
      const attemptsUsed = normalizeNonNegativeInt(view.attemptsUsed, 0);
      const attemptsLimit = normalizeNonNegativeInt(view.attemptsLimit, 0);
      const canRetry = remaining === 0;
      const formattedCooldown = formatCooldown(remaining);

      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="Sign-in cooldown"
          headerActions={headerActions}
          aside={<RecoveryAside />}
        >
          <section aria-labelledby="signin-recovery-heading" className="sledge-fold flex flex-col gap-5 p-6">
            <Display id="signin-recovery-heading">Wait before requesting another link</Display>

            <Notice tone={canRetry ? 'info' : 'hold'} verb={canRetry ? 'Ready' : 'Hold'}>
              {canRetry
                ? 'Cooldown complete. You can request a fresh verified-inbox link now.'
                : 'Too many sign-in link requests in a short window. Wait until the timer reaches zero before trying again.'}
            </Notice>

            <dl className="sledge-perforated grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm leading-5 text-pine/85">Cooldown remaining</dt>
                <dd className="tabular-nums text-2xl leading-8 font-semibold text-pine">
                  {formattedCooldown}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-sm leading-5 text-pine/85">Attempts used</dt>
                <dd className="tabular-nums text-base leading-6 font-medium text-pine">
                  {attemptsUsed} of {attemptsLimit}
                </dd>
              </div>
              {view.inboxHint ? (
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <dt className="text-sm leading-5 text-pine/85">Inbox</dt>
                  <dd className="break-words text-base leading-6 font-medium text-pine">
                    {view.inboxHint}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                disabled={!canRetry}
                busy={view.busy}
                busyLabel="Requesting link…"
                onClick={() => onIntent?.({ type: 'retry-resend' })}
              >
                {canRetry ? 'Request new sign-in link' : `Retry in ${formattedCooldown}`}
              </Button>
              <Button
                variant="secondary"
                disabled={view.busy}
                onClick={() => onIntent?.({ type: 'back-to-welcome' })}
              >
                Back to welcome
              </Button>
            </div>
          </section>
        </LetterShell>
      );
    }

    case 'session-recovery': {
      const isMismatch = view.reason === 'callback-mismatch';
      return (
        <LetterShell
          key={view.kind}
          brandSubtitle="Session recovery"
          headerActions={headerActions}
          aside={<RecoveryAside />}
        >
          <section aria-labelledby="signin-recovery-heading" className="sledge-fold flex flex-col gap-5 p-6">
            <Display id="signin-recovery-heading">
              {isMismatch ? 'Sign-in link did not match this browser' : 'Your sign-in session expired'}
            </Display>

            <Notice tone="warning" verb="Check">
              {view.detail}
            </Notice>

            <Body measure>
              Start a fresh verified-inbox sign-in from this browser tab. Expired or cross-tab
              callbacks are rejected automatically to protect your letters.
            </Body>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                busy={view.busy}
                busyLabel="Starting sign-in…"
                onClick={() => onIntent?.({ type: 'continue-verified-inbox' })}
              >
                Start fresh sign-in
              </Button>
              <Button
                variant="secondary"
                disabled={view.busy}
                onClick={() => onIntent?.({ type: 'back-to-welcome' })}
              >
                Back to welcome
              </Button>
            </div>
          </section>
        </LetterShell>
      );
    }
  }
}
