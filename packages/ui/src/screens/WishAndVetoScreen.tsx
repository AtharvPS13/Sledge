import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { AudienceHint, CheckboxField, TextField } from '../components/Fields';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { PairPicker } from '../components/PairPicker';
import { Stamp } from '../components/Stamp';
import { TermsStrip } from '../components/TermsStrip';
import { Body, Display, Heading, Secondary } from '../components/Typography';
import { WishCard } from '../components/WishCard';
import type {
  PairPickerSeat,
  WishNote,
  WishVetoDraft,
  WishVetoIntent,
  WishVetoValidationErrors,
  WishVetoView,
} from '../contracts/wishWait';

export interface WishAndVetoScreenProps {
  view: WishVetoView;
  onIntent?: (intent: WishVetoIntent) => void;
}

const MAX_WISH_FIELD_LENGTH = 100;

function normalizeEpoch(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function filterEligibleSeats(
  seats: readonly PairPickerSeat[],
  viewerMemberId: string,
): PairPickerSeat[] {
  return seats.filter((seat) => seat.memberId !== viewerMemberId);
}

function filterValidExcludedIds(
  ids: readonly string[],
  eligibleSeats: readonly PairPickerSeat[],
): string[] {
  const validSet = new Set(eligibleSeats.map((seat) => seat.memberId));
  return ids.filter((id) => validSet.has(id));
}

function validateWishInputs(
  wish: WishNote,
  requireContent: boolean,
): WishVetoValidationErrors {
  if (wish.surpriseMe) return {};
  const errors: { like1?: string; like2?: string; avoid?: string } = {};

  if (wish.likes[0].length > MAX_WISH_FIELD_LENGTH) {
    errors.like1 = `Keep your first like within ${MAX_WISH_FIELD_LENGTH} characters.`;
  }
  if (wish.likes[1].length > MAX_WISH_FIELD_LENGTH) {
    errors.like2 = `Keep your second like within ${MAX_WISH_FIELD_LENGTH} characters.`;
  }
  if (wish.avoid.length > MAX_WISH_FIELD_LENGTH) {
    errors.avoid = `Keep your avoid note within ${MAX_WISH_FIELD_LENGTH} characters.`;
  }

  if (
    requireContent &&
    wish.likes[0].trim().length === 0 &&
    wish.likes[1].trim().length === 0 &&
    !errors.like1
  ) {
    errors.like1 = 'Add at least one gift like, or select Surprise me instead.';
  }

  return errors;
}

/**
 * Screen 06 — Participant wish card (2 likes + 1 avoid up to 100 chars each, or "Surprise me")
 * and private mutual-exclusion PairPicker (§7, §10, §11.2).
 * Preserves local form edits across parent busyAction, errors, and statusNotice updates;
 * only re-syncs draft state when roomId or rosterEpoch changes.
 */
export function WishAndVetoScreen({ view, onIntent }: WishAndVetoScreenProps) {
  const safeRosterEpoch = normalizeEpoch(view.rosterEpoch);
  const eligibleSeats = filterEligibleSeats(view.rosterSeats, view.viewerMemberId);

  const [surpriseMe, setSurpriseMe] = useState(view.draft.wish.surpriseMe);
  const [like1, setLike1] = useState(view.draft.wish.likes[0]);
  const [like2, setLike2] = useState(view.draft.wish.likes[1]);
  const [avoid, setAvoid] = useState(view.draft.wish.avoid);
  const [excludedMemberIds, setExcludedMemberIds] = useState<string[]>(() =>
    filterValidExcludedIds(view.draft.excludedMemberIds, eligibleSeats),
  );
  const [validationErrors, setValidationErrors] = useState<WishVetoValidationErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  const syncKey = `${view.roomId}:${safeRosterEpoch}`;
  const lastSyncKeyRef = useRef(syncKey);

  useEffect(() => {
    if (lastSyncKeyRef.current === syncKey) return;
    lastSyncKeyRef.current = syncKey;
    const nextEligible = filterEligibleSeats(view.rosterSeats, view.viewerMemberId);
    setSurpriseMe(view.draft.wish.surpriseMe);
    setLike1(view.draft.wish.likes[0]);
    setLike2(view.draft.wish.likes[1]);
    setAvoid(view.draft.wish.avoid);
    setExcludedMemberIds(filterValidExcludedIds(view.draft.excludedMemberIds, nextEligible));
    setValidationErrors({});
  }, [syncKey, view.draft, view.rosterSeats, view.viewerMemberId]);

  const isBusy = Boolean(view.busyAction);
  const currentWish: WishNote = {
    surpriseMe,
    likes: [like1, like2],
    avoid,
  };

  const buildDraft = (): WishVetoDraft => ({
    wish: surpriseMe
      ? { surpriseMe: true, likes: ['', ''], avoid: '' }
      : { surpriseMe: false, likes: [like1.trim(), like2.trim()], avoid: avoid.trim() },
    excludedMemberIds: filterValidExcludedIds(excludedMemberIds, eligibleSeats),
  });

  const focusFirstError = (errors: WishVetoValidationErrors) => {
    const targetName = errors.like1
      ? 'wish-like-1'
      : errors.like2
        ? 'wish-like-2'
        : errors.avoid
          ? 'wish-avoid'
          : undefined;
    if (targetName) {
      formRef.current?.querySelector<HTMLInputElement>(`[name="${targetName}"]`)?.focus();
    }
  };

  const handleSaveDraft = () => {
    if (isBusy) return;
    const errors = validateWishInputs(currentWish, false);
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      focusFirstError(errors);
      return;
    }
    setValidationErrors({});
    onIntent?.({
      type: 'save-wish-draft',
      roomId: view.roomId,
      rosterEpoch: safeRosterEpoch,
      draft: buildDraft(),
    });
  };

  const handleConfirmReady = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    const errors = validateWishInputs(currentWish, true);
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      focusFirstError(errors);
      return;
    }
    setValidationErrors({});
    onIntent?.({
      type: 'confirm-wish-ready',
      roomId: view.roomId,
      rosterEpoch: safeRosterEpoch,
      draft: buildDraft(),
    });
  };

  const like1Error = validationErrors.like1 ?? view.errors?.like1;
  const like2Error = validationErrors.like2 ?? view.errors?.like2;
  const avoidError = validationErrors.avoid ?? view.errors?.avoid;
  const exclusionsError = view.errors?.exclusions;
  const formError = view.errors?.form;

  return (
    <LetterShell
      brandSubtitle="Wish & exclusions"
      headerActions={
        <Button
          variant="ghost"
          disabled={isBusy}
          onClick={() => onIntent?.({ type: 'back-to-waiting', roomId: view.roomId })}
        >
          Back to waiting room
        </Button>
      }
      aside={
        <div className="flex flex-col gap-5">
          <section aria-labelledby="wish-terms-aside" className="sledge-fold flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Heading as="h2" id="wish-terms-aside">
                  Room terms
                </Heading>
                <Secondary className="mt-1 text-pine/85">
                  Roster epoch {safeRosterEpoch}
                </Secondary>
              </div>
              <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
            </div>
            <div className="sledge-perforated pt-4">
              <TermsStrip terms={view.terms} />
            </div>
          </section>

          <div className="flex flex-col gap-2">
            <AudienceHint
              audience="private"
              text="Preview of what your matched giver will read after the draw."
            />
            <WishCard
              wish={currentWish}
              heading="Your card preview"
              headingAs="h2"
              headingId="wish-self-preview-heading"
            />
          </div>
        </div>
      }
    >
      <form
        ref={formRef}
        noValidate
        onSubmit={handleConfirmReady}
        className="flex flex-col gap-6"
      >
        <section aria-labelledby="wish-header-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <Display id="wish-header-heading">{view.terms.title}</Display>
              <Secondary className="mt-1 break-words [overflow-wrap:anywhere] text-pine/85">
                Writing as <strong className="font-semibold text-pine">{view.viewerAlias}</strong>
                {view.viewerRole === 'playing-host' ? ' (playing host)' : ''} ·{' '}
                {view.isReady ? 'Marked ready' : 'Draft in progress'}
              </Secondary>
            </div>
            <Stamp dateLabel={view.postmarkDateLabel} officeLabel="SLEDGE POST" decorative />
          </div>

          <AudienceHint
            audience="host"
            text="The host and roster only see whether you are Ready or Pending—never your wishes or exclusions."
          />

          {view.rosterChanged ? (
            <Notice tone="warning" verb="Review">
              <strong className="font-semibold">{view.rosterChanged.headline}</strong>{' '}
              {view.rosterChanged.message}
            </Notice>
          ) : null}

          {view.statusNotice ? (
            <Notice tone={view.statusNotice.tone} verb={view.statusNotice.verb}>
              {view.statusNotice.text}
            </Notice>
          ) : null}

          {formError ? (
            <Notice tone="warning" verb="Check">
              {formError}
            </Notice>
          ) : null}
        </section>

        <section aria-labelledby="wish-note-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <div className="flex flex-col gap-2">
            <Heading as="h2" id="wish-note-heading">
              Your gift wish card
            </Heading>
            <Body measure className="text-pine/90">
              Share up to two likes and one avoid (100 characters each), or ask your giver to
              surprise you.
            </Body>
            <div>
              <AudienceHint
                audience="private"
                text="Only your matched giver reads this after letters open—never the host or other friends."
              />
            </div>
          </div>

          <CheckboxField
            name="wish-surprise-me"
            label="Surprise me instead"
            hint="Skip likes and avoids—let your matched giver choose within the room budget and gift mode."
            disabled={isBusy}
            checked={surpriseMe}
            onChange={(event) => {
              setSurpriseMe(event.target.checked);
              setValidationErrors({});
            }}
          />

          <div className="sledge-perforated flex flex-col gap-4 pt-4">
            <TextField
              name="wish-like-1"
              label="First like"
              maxLength={MAX_WISH_FIELD_LENGTH}
              disabled={isBusy || surpriseMe}
              value={like1}
              onChange={(event) => {
                setLike1(event.target.value);
                if (validationErrors.like1) {
                  setValidationErrors((prev) => ({ ...prev, like1: undefined }));
                }
              }}
              placeholder="e.g. Filter coffee beans or wool socks…"
              hint={
                surpriseMe
                  ? 'Disabled while Surprise me is selected.'
                  : `${like1.length}/${MAX_WISH_FIELD_LENGTH} characters`
              }
              error={like1Error}
            />

            <TextField
              name="wish-like-2"
              label="Second like (optional)"
              maxLength={MAX_WISH_FIELD_LENGTH}
              disabled={isBusy || surpriseMe}
              value={like2}
              onChange={(event) => {
                setLike2(event.target.value);
                if (validationErrors.like2) {
                  setValidationErrors((prev) => ({ ...prev, like2: undefined }));
                }
              }}
              placeholder="e.g. Short-story paperback or ceramic mug…"
              hint={
                surpriseMe
                  ? 'Disabled while Surprise me is selected.'
                  : `${like2.length}/${MAX_WISH_FIELD_LENGTH} characters`
              }
              error={like2Error}
            />

            <TextField
              name="wish-avoid"
              label="Please avoid (optional)"
              maxLength={MAX_WISH_FIELD_LENGTH}
              disabled={isBusy || surpriseMe}
              value={avoid}
              onChange={(event) => {
                setAvoid(event.target.value);
                if (validationErrors.avoid) {
                  setValidationErrors((prev) => ({ ...prev, avoid: undefined }));
                }
              }}
              placeholder="e.g. Scented candles or almonds…"
              hint={
                surpriseMe
                  ? 'Disabled while Surprise me is selected.'
                  : `${avoid.length}/${MAX_WISH_FIELD_LENGTH} characters`
              }
              error={avoidError}
            />
          </div>
        </section>

        <section aria-labelledby="pair-picker-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div>
            <AudienceHint
              audience="private"
              text="Kept strictly private—used only during matching; no participant or host sees exclusions."
            />
          </div>
          <PairPicker
            headingId="pair-picker-heading"
            seats={eligibleSeats}
            viewerMemberId={view.viewerMemberId}
            selectedMemberIds={excludedMemberIds}
            onChange={(nextIds) =>
              setExcludedMemberIds(filterValidExcludedIds(nextIds, eligibleSeats))
            }
            disabled={isBusy}
            error={exclusionsError}
          />
        </section>

        <section aria-labelledby="wish-submit-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-2">
            <Heading as="h2" id="wish-submit-heading">
              Save or mark yourself ready
            </Heading>
            <div>
              <AudienceHint
                audience="host"
                text="Confirming ready signals the host that your seat is prepared for the draw."
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={isBusy && view.busyAction !== 'saving-draft'}
              busy={view.busyAction === 'saving-draft'}
              busyLabel="Saving draft…"
              onClick={handleSaveDraft}
            >
              Save draft
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isBusy && view.busyAction !== 'confirming-ready'}
              busy={view.busyAction === 'confirming-ready'}
              busyLabel="Confirming ready…"
            >
              Confirm ready
            </Button>
          </div>
        </section>
      </form>
    </LetterShell>
  );
}
