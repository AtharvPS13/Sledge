import type {
  SafetyHelpTopic,
  SafetyPrivacyPromise,
  SafetySurfacesView,
  U8SafetyView,
} from '../contracts/safety';

const SAFETY_PRIVACY_PROMISES: readonly SafetyPrivacyPromise[] = [
  {
    id: 'no-personal-contact',
    title: 'No addresses, phone numbers, or wallets collected',
    summary:
      'Sledge never asks for or stores home addresses, phone numbers, bank cards, or crypto wallet keys. Coordinate delivery only with people you already know.',
  },
  {
    id: 'secret-draw-isolation',
    title: 'Private wishes, vetoes, and draws stay isolated',
    summary:
      'Only you see your private pair veto and your own matched letter. Peer wishes, veto authors, and full room draw maps are never exposed.',
  },
  {
    id: 'immutable-receipts',
    title: 'Public round receipts are immutable',
    summary:
      'When a room records a draw commitment, that public receipt stays verifiable on-chain or in the round log without linking your verified inbox or alias.',
  },
] as const;

const SAFETY_HELP_TOPICS: readonly SafetyHelpTopic[] = [
  {
    id: 'help-delete-blocked',
    question: 'Why is account deletion blocked while a room is active?',
    answer:
      'Active rooms rely on your seat until the exchange finishes or you leave the round cleanly. Once you have zero active rooms, you can delete your account immediately.',
  },
  {
    id: 'help-public-receipts',
    question: 'What happens to public receipts if I delete my account?',
    answer:
      'Public draw commitments do not contain names, aliases, or inbox addresses. Deleting your account removes your profile and signs you out while public commitments stay intact.',
  },
  {
    id: 'help-report-handling',
    question: 'Who reads an incident or safety report?',
    answer:
      'Reports go only to Sledge safety moderators using a redacted case reference. Room hosts and other participants never see your report or draw details.',
  },
] as const;

export const U8_SAFETY_FIXTURES = {
  safetyAccountEligible: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-active',
      postmarkDateLabel: '22 DEC',
      account: {
        displayAlias: 'Cedar Sparrow',
        inboxLabel: 'sparrow@postbox.example',
        activeRoomCount: 0,
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
      deletion: {
        kind: 'eligible',
        activeRoomCount: 0,
        headline: 'Eligible for immediate deletion',
        explanation:
          'You have no active rooms. Deleting your account removes your alias and verified inbox session and signs you out immediately.',
        confirmTitle: 'Delete your Sledge account?',
        confirmDescription:
          'This removes your account details and signs you out right away. Existing immutable public round receipts stay unlinked.',
        confirmLabel: 'Confirm delete account',
      },
      helpTopics: SAFETY_HELP_TOPICS,
      reportSheet: {
        kind: 'closed',
        triggerLabel: 'Report an issue',
      },
    },
  },
  safetyDeletionBlocked: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-active',
      postmarkDateLabel: '22 DEC',
      account: {
        displayAlias: 'Cedar Sparrow',
        inboxLabel: 'sparrow@postbox.example',
        activeRoomCount: 2,
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
      deletion: {
        kind: 'blocked',
        activeRoomCount: 2,
        headline: 'Account deletion is paused while rooms are active',
        blockedReason:
          'Leave or finish your open exchanges before deleting your account so no friend is left without a giver.',
        guidance:
          'Open My letters to leave an unpurchased round or finish sending your current gifts, then return here.',
      },
      helpTopics: SAFETY_HELP_TOPICS,
      reportSheet: {
        kind: 'closed',
        triggerLabel: 'Report an issue',
      },
      highlightedSection: 'deletion',
    },
  },
  safetyDeletionRetryError: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-active',
      postmarkDateLabel: '22 DEC',
      account: {
        displayAlias: 'Cedar Sparrow',
        inboxLabel: 'sparrow@postbox.example',
        activeRoomCount: 0,
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
      deletion: {
        kind: 'retry-error',
        activeRoomCount: 0,
        headline: 'Could not delete account yet',
        message:
          'The post office service timed out before finishing your account removal. Your session is still active; try again in a moment.',
        retryLabel: 'Retry account deletion',
      },
      helpTopics: SAFETY_HELP_TOPICS,
      reportSheet: {
        kind: 'closed',
        triggerLabel: 'Report an issue',
      },
      highlightedSection: 'deletion',
    },
  },
  safetyDeletionSignedOut: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-deleted',
      postmarkDateLabel: '22 DEC',
      deletion: {
        kind: 'deleted',
        signedOut: true,
        headline: 'Account deleted',
        confirmationMessage:
          'Your alias and inbox link have been removed and you are now signed out on this device.',
        deletedAtIso: '2026-12-22T11:40:00Z',
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
    },
  },
  safetyReportOpen: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-active',
      postmarkDateLabel: '22 DEC',
      account: {
        displayAlias: 'Cedar Sparrow',
        inboxLabel: 'sparrow@postbox.example',
        activeRoomCount: 1,
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
      deletion: {
        kind: 'blocked',
        activeRoomCount: 1,
        headline: 'Account deletion is paused while rooms are active',
        blockedReason:
          'You still have an active exchange in progress.',
        guidance:
          'Complete or exit the active room before deleting your account.',
      },
      helpTopics: SAFETY_HELP_TOPICS,
      reportSheet: {
        kind: 'open',
        presentation: 'panel',
        headline: 'Send a safety report',
        audience: 'private',
        audienceHintText:
          'Sent only to Sledge safety moderators; never shown to room hosts or participants.',
        maxSummaryChars: 500,
        draft: {
          category: 'unwanted-invite',
          summary: '',
          roomContextLabel: 'Monsoon Book Club',
        },
      },
      highlightedSection: 'report',
    },
  },
  safetyReportRetryError: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-active',
      postmarkDateLabel: '22 DEC',
      account: {
        displayAlias: 'Cedar Sparrow',
        inboxLabel: 'sparrow@postbox.example',
        activeRoomCount: 1,
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
      deletion: {
        kind: 'blocked',
        activeRoomCount: 1,
        headline: 'Account deletion is paused while rooms are active',
        blockedReason:
          'You still have an active exchange in progress.',
        guidance:
          'Complete or exit the active room before deleting your account.',
      },
      helpTopics: SAFETY_HELP_TOPICS,
      reportSheet: {
        kind: 'open',
        presentation: 'panel',
        headline: 'Send a safety report',
        audience: 'private',
        audienceHintText:
          'Sent only to Sledge safety moderators; never shown to room hosts or participants.',
        maxSummaryChars: 500,
        draft: {
          category: 'receipt-mismatch',
          summary: 'The commitment prefix on Monsoon Book Club v1 differed after refresh.',
          roomContextLabel: 'Monsoon Book Club',
        },
        retryError: {
          headline: 'Report not sent',
          message:
            'Could not reach the safety desk right now. Your category and summary are preserved—try sending again.',
          retryLabel: 'Retry report',
        },
      },
      highlightedSection: 'report',
    },
  },
  safetyReportSubmitted: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-active',
      postmarkDateLabel: '22 DEC',
      account: {
        displayAlias: 'Cedar Sparrow',
        inboxLabel: 'sparrow@postbox.example',
        activeRoomCount: 1,
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
      deletion: {
        kind: 'blocked',
        activeRoomCount: 1,
        headline: 'Account deletion is paused while rooms are active',
        blockedReason:
          'You still have an active exchange in progress.',
        guidance:
          'Complete or exit the active room before deleting your account.',
      },
      helpTopics: SAFETY_HELP_TOPICS,
      reportSheet: {
        kind: 'submitted',
        presentation: 'panel',
        headline: 'Safety report received',
        confirmationMessage:
          'Your report was logged for safety review without exposing your inbox or room draw.',
        category: 'receipt-mismatch',
        redactedCaseRef: 'SLG-••••-7K2P',
        submittedAtIso: '2026-12-22T10:15:00Z',
      },
      highlightedSection: 'report',
    },
  },
  safetyHelpAndPrivacy: {
    screen: 'safety-surfaces',
    view: {
      kind: 'safety-active',
      postmarkDateLabel: '22 DEC',
      account: {
        displayAlias: 'Cedar Sparrow',
        inboxLabel: 'sparrow@postbox.example',
        activeRoomCount: 1,
      },
      privacyPromises: SAFETY_PRIVACY_PROMISES,
      deletion: {
        kind: 'blocked',
        activeRoomCount: 1,
        headline: 'Account deletion is paused while rooms are active',
        blockedReason:
          'Complete or exit your active room before deleting your account.',
        guidance:
          'Open My letters to check your exchange status.',
      },
      helpTopics: SAFETY_HELP_TOPICS,
      reportSheet: {
        kind: 'closed',
        triggerLabel: 'Report an issue',
      },
      highlightedSection: 'help',
    },
  },
} as const satisfies Record<string, U8SafetyView>;

export type U8FixtureId = keyof typeof U8_SAFETY_FIXTURES;

export const U8_SAFETY_SCREEN_FIXTURES: Readonly<
  Record<U8FixtureId, SafetySurfacesView>
> = {
  safetyAccountEligible: U8_SAFETY_FIXTURES.safetyAccountEligible.view,
  safetyDeletionBlocked: U8_SAFETY_FIXTURES.safetyDeletionBlocked.view,
  safetyDeletionRetryError: U8_SAFETY_FIXTURES.safetyDeletionRetryError.view,
  safetyDeletionSignedOut: U8_SAFETY_FIXTURES.safetyDeletionSignedOut.view,
  safetyReportOpen: U8_SAFETY_FIXTURES.safetyReportOpen.view,
  safetyReportRetryError: U8_SAFETY_FIXTURES.safetyReportRetryError.view,
  safetyReportSubmitted: U8_SAFETY_FIXTURES.safetyReportSubmitted.view,
  safetyHelpAndPrivacy: U8_SAFETY_FIXTURES.safetyHelpAndPrivacy.view,
};
