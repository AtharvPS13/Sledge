import type {
  LocalPromptRoomView,
  PromptBoardEntry,
  U9LocalPromptView,
} from '../contracts/localPrompt';

const BASE_ROOM = {
  kind: 'local-prompt-room',
  roomId: 'room-local-postcard-pilot',
  roomTitle: 'Winter Postcard Pilot',
  revision: 4,
  postmarkDateLabel: '22 DEC',
  viewerAlias: 'FrostFinch',
  canRefresh: true,
} as const;

const SAMPLE_ENTRIES: readonly PromptBoardEntry[] = [
  {
    kind: 'visible',
    contentId: '11111111-1111-4111-8111-111111111101',
    promptId: 'BooksOrCocoa',
    choice: 'Books',
    alias: 'CedarOwl',
    canHide: true,
    canReport: true,
  },
  {
    kind: 'visible',
    contentId: '11111111-1111-4111-8111-111111111102',
    promptId: 'BooksOrCocoa',
    choice: 'Cocoa',
    alias: 'PineBadger',
    canHide: true,
    canReport: true,
  },
  {
    kind: 'hidden',
    contentId: '11111111-1111-4111-8111-111111111103',
    canReport: true,
  },
] as const;

export const U9_LOCAL_PROMPT_FIXTURES = {
  localPromptMissingBoard: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: false,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 0,
        maxPosts: 3,
      },
      board: {
        kind: 'missing-board',
        headline: 'Prompt board unavailable',
        explanation:
          'No prompt board was returned for this seat yet. Seat approval alone does not opt you in—accept prompt consent to view or post preset answers.',
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptEmptyBoard: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: true,
        postsUsed: 0,
        maxPosts: 3,
      },
      board: {
        kind: 'empty',
        headline: 'No preset answers yet',
        explanation:
          'You are opted in and the board is open. Choose Books or Cocoa to post the first room answer.',
        prompts: [],
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptLoading: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      canRefresh: false,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: false,
        busy: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 1,
        maxPosts: 3,
        busy: true,
      },
      board: {
        kind: 'loading',
        headline: 'Loading preset prompt board',
        explanation: 'Fetching the latest room revision and visible preset answers.',
        skeletonCount: 3,
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptActive: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: true,
        postsUsed: 1,
        maxPosts: 3,
      },
      board: {
        kind: 'active',
        headline: 'Preset prompt board',
        explanation:
          'Only preset choices and room aliases appear here. Hiding an answer removes its choice and alias for you while keeping the ID available for private reporting.',
        prompts: SAMPLE_ENTRIES,
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptCooldown: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: 'Cocoa',
        canPostPrompt: false,
        postsUsed: 1,
        maxPosts: 3,
        cooldownSecondsRemaining: 60,
      },
      board: {
        kind: 'cooldown',
        headline: 'Wait 60 seconds before posting again',
        explanation:
          'The pilot rate limit (HTTP 429) allows at most one preset answer every 60 seconds per member.',
        retryAfterSeconds: 60,
        prompts: SAMPLE_ENTRIES,
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptLimitReached: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 3,
        maxPosts: 3,
      },
      board: {
        kind: 'limit-reached',
        headline: '3-post room limit reached',
        explanation:
          'Each member may post at most 3 preset answers per room, including posts removed when consent was withdrawn.',
        postsUsed: 3,
        maxPosts: 3,
        prompts: SAMPLE_ENTRIES.slice(0, 2),
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptStaleRevision: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: 'Books',
        canPostPrompt: false,
        postsUsed: 1,
        maxPosts: 3,
      },
      board: {
        kind: 'stale-revision',
        headline: 'Room revision is out of date',
        explanation:
          'Another room update landed since revision 4. Refresh the room directory before posting, hiding, or reporting.',
        canRefresh: true,
        refreshLabel: 'Refresh room',
        prompts: SAMPLE_ENTRIES,
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptBlocked: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: true,
        postsUsed: 1,
        maxPosts: 3,
      },
      board: {
        kind: 'blocked',
        headline: 'Personal block active',
        explanation:
          'Personal blocks suppress both directions and offer no contact path between blocked members.',
        hideBeforeBlockNote:
          'Hide an answer before blocking that member if you want to keep its hidden placeholder ID for private reporting.',
        prompts: [
          SAMPLE_ENTRIES[0],
          {
            kind: 'hidden',
            contentId: '11111111-1111-4111-8111-111111111103',
            canReport: true,
          },
        ],
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptPaused: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: false,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 1,
        maxPosts: 3,
      },
      board: {
        kind: 'paused',
        headline: 'Board paused for safety hold',
        explanation:
          'This postcard room has an active safety hold or open quarantine/suspend review. Prompt posting and display are paused.',
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptUnavailableReviewer: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: false,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 0,
        maxPosts: 3,
      },
      board: {
        kind: 'unavailable-reviewer',
        headline: 'Board paused: independent reviewers unavailable',
        explanation:
          'The pilot requires at least two independent non-host, non-participant reviewers on duty before the prompt board can open.',
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptPostDraw: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: false,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 2,
        maxPosts: 3,
      },
      board: {
        kind: 'post-draw',
        headline: 'Draw started — prompt board removed',
        explanation:
          'Preset prompt responses are shown only before the draw and never influence matching.',
      },
      reportSheet: { kind: 'closed' },
    },
  },
  localPromptForbiddenRole: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      consent: {
        policyVersion: 1,
        accepted: true,
        canToggleConsent: true,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 1,
        maxPosts: 3,
      },
      board: {
        kind: 'paused',
        headline: 'Board paused for case review',
        explanation:
          'An open case is under independent review while the prompt board remains paused.',
      },
      reportSheet: { kind: 'closed' },
      safetyNotice: {
        kind: 'forbidden-role',
        verb: 'Review restricted',
        message:
          'Hosts, room participants, and the steward who issued a prior decision cannot decide this case or appeal.',
      },
      caseReview: {
        caseId: '22222222-2222-4222-8222-222222222201',
        contentId: '11111111-1111-4111-8111-111111111102',
        promptId: 'BooksOrCocoa',
        choice: 'Cocoa',
        alias: 'PineBadger',
        category: 'Privacy',
        action: 'Quarantine',
        appealed: true,
        canReview: false,
        restrictionNotice:
          'Your current seat or prior steward action does not allow deciding this appeal.',
      },
    },
  },
  localPromptMissingReason: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      viewerAlias: 'SnowyWren',
      consent: {
        policyVersion: 1,
        accepted: false,
        canToggleConsent: false,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 0,
        maxPosts: 3,
      },
      board: {
        kind: 'paused',
        headline: 'Board paused for independent review',
        explanation:
          'An independent reviewer sees preset prompt evidence only, with zero reporter identity.',
      },
      reportSheet: { kind: 'closed' },
      safetyNotice: {
        kind: 'missing-reason',
        verb: 'Reason required',
        message:
          'Select one of the preset review reasons before recording a decision on this case.',
      },
      caseReview: {
        caseId: '22222222-2222-4222-8222-222222222202',
        contentId: '11111111-1111-4111-8111-111111111102',
        promptId: 'BooksOrCocoa',
        choice: 'Cocoa',
        alias: 'PineBadger',
        category: 'Harassment',
        appealed: false,
        canReview: true,
        selectedAction: 'Quarantine',
        selectedReason: '',
        reasonError: 'Choose a preset review reason before submitting.',
      },
    },
  },
  localPromptRefreshConflict: {
    screen: 'local-prompt-room',
    view: {
      ...BASE_ROOM,
      viewerAlias: 'SnowyWren',
      consent: {
        policyVersion: 1,
        accepted: false,
        canToggleConsent: false,
      },
      composer: {
        promptId: 'BooksOrCocoa',
        selectedChoice: '',
        canPostPrompt: false,
        postsUsed: 0,
        maxPosts: 3,
      },
      board: {
        kind: 'stale-revision',
        headline: 'Room revision changed during review',
        explanation:
          'Refresh the room to fetch the latest revision before recording a review decision.',
        canRefresh: true,
        refreshLabel: 'Refresh room',
        prompts: SAMPLE_ENTRIES,
      },
      reportSheet: { kind: 'closed' },
      safetyNotice: {
        kind: 'refresh-conflict',
        verb: 'Refresh needed',
        message:
          'This case or room changed on another request (stale revision). Refresh to load the current revision before acting.',
        canRefresh: true,
        refreshLabel: 'Refresh room',
      },
      caseReview: {
        caseId: '22222222-2222-4222-8222-222222222203',
        contentId: '11111111-1111-4111-8111-111111111101',
        promptId: 'BooksOrCocoa',
        choice: 'Books',
        alias: 'CedarOwl',
        category: 'Other',
        action: 'Quarantine',
        appealed: true,
        canReview: true,
        selectedAction: 'Restore',
        selectedReason: 'Appeal upheld',
      },
    },
  },
} as const satisfies Record<string, U9LocalPromptView>;

export type U9FixtureId = keyof typeof U9_LOCAL_PROMPT_FIXTURES;

export const U9_LOCAL_PROMPT_SCREEN_FIXTURES: Readonly<
  Record<U9FixtureId, LocalPromptRoomView>
> = {
  localPromptMissingBoard: U9_LOCAL_PROMPT_FIXTURES.localPromptMissingBoard.view,
  localPromptEmptyBoard: U9_LOCAL_PROMPT_FIXTURES.localPromptEmptyBoard.view,
  localPromptLoading: U9_LOCAL_PROMPT_FIXTURES.localPromptLoading.view,
  localPromptActive: U9_LOCAL_PROMPT_FIXTURES.localPromptActive.view,
  localPromptCooldown: U9_LOCAL_PROMPT_FIXTURES.localPromptCooldown.view,
  localPromptLimitReached: U9_LOCAL_PROMPT_FIXTURES.localPromptLimitReached.view,
  localPromptStaleRevision: U9_LOCAL_PROMPT_FIXTURES.localPromptStaleRevision.view,
  localPromptBlocked: U9_LOCAL_PROMPT_FIXTURES.localPromptBlocked.view,
  localPromptPaused: U9_LOCAL_PROMPT_FIXTURES.localPromptPaused.view,
  localPromptUnavailableReviewer: U9_LOCAL_PROMPT_FIXTURES.localPromptUnavailableReviewer.view,
  localPromptPostDraw: U9_LOCAL_PROMPT_FIXTURES.localPromptPostDraw.view,
  localPromptForbiddenRole: U9_LOCAL_PROMPT_FIXTURES.localPromptForbiddenRole.view,
  localPromptMissingReason: U9_LOCAL_PROMPT_FIXTURES.localPromptMissingReason.view,
  localPromptRefreshConflict: U9_LOCAL_PROMPT_FIXTURES.localPromptRefreshConflict.view,
};
