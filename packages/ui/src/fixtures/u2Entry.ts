import type {
  SignInRecoveryView,
  U2EntryView,
  WelcomeScreenView,
} from '../contracts/entry';

export const U2_ENTRY_FIXTURES = {
  newVisitor: {
    screen: 'welcome',
    view: {
      kind: 'signed-out',
      seasonLabel: 'Winter 2026 Post',
    },
  },
  returningEmpty: {
    screen: 'welcome',
    view: {
      kind: 'returning-empty',
      account: {
        displayAlias: 'Asha Menon',
        inboxLabel: 'asha.demo@sledge.example',
      },
    },
  },
  returningActive: {
    screen: 'welcome',
    view: {
      kind: 'returning-active',
      account: {
        displayAlias: 'Asha Menon',
        inboxLabel: 'asha.demo@sledge.example',
      },
      rooms: [
        {
          roomId: 'room-kerala-books',
          roomName: 'Monsoon Book Club',
          role: 'participant',
          memberAlias: 'Cedar Sparrow',
          budgetInr: 700,
          sendByIso: '2026-12-22T12:30:00Z',
          postmarkDateLabel: '22 DEC',
          status: {
            tone: 'protected',
            verb: 'Protected',
            text: 'Match sealed. Open this room to read your assigned letter.',
          },
          actionLabel: 'Open room',
        },
        {
          roomId: 'room-studio-tea',
          roomName: 'Studio Chai Circle',
          role: 'non-playing-host',
          budgetInr: 0,
          sendByIso: '2026-12-24T15:00:00Z',
          postmarkDateLabel: '24 DEC',
          status: {
            tone: 'info',
            verb: 'Ready',
            text: 'Organiser view only; 6 of 8 notes sealed before draw.',
          },
          actionLabel: 'Manage room',
        },
        {
          roomId: 'room-hostel-winter',
          roomName: 'North Wing Winter Post',
          role: 'playing-host',
          memberAlias: 'Pine Lantern',
          budgetInr: 500,
          sendByIso: '2026-12-23T18:29:00Z',
          postmarkDateLabel: '23 DEC',
          status: {
            tone: 'warning',
            verb: 'Check',
            text: 'Send-by date shifted; review terms before shopping.',
          },
          actionLabel: 'Review room',
        },
      ],
    },
  },
  loading: {
    screen: 'welcome',
    view: {
      kind: 'loading',
      skeletonCount: 2,
    },
  },
  retryError: {
    screen: 'welcome',
    view: {
      kind: 'error',
      headline: 'Could not load your letters',
      message:
        'The post office took too long to respond. Retry to fetch your current rooms.',
      retryLabel: 'Retry loading letters',
    },
  },
  signInHandoff: {
    screen: 'sign-in-recovery',
    view: {
      kind: 'verified-inbox-handoff',
      providerLabel: 'your verified inbox provider',
      expectedInboxHint: 'a***@sledge.example',
      returnContextLabel: 'Return to My letters after verification',
    },
  },
  wrongInbox: {
    screen: 'sign-in-recovery',
    view: {
      kind: 'wrong-inbox',
      signedInInbox: 'work.desk@sledge.example',
      reason:
        'This invite or session does not belong to the inbox currently signed in on this browser.',
    },
  },
  quotaCooldown: {
    screen: 'sign-in-recovery',
    view: {
      kind: 'quota-cooldown',
      cooldownSecondsRemaining: 75,
      attemptsUsed: 3,
      attemptsLimit: 3,
      inboxHint: 'a***@sledge.example',
    },
  },
  expiredSession: {
    screen: 'sign-in-recovery',
    view: {
      kind: 'session-recovery',
      reason: 'expired-session',
      detail:
        'Your sign-in window timed out or opened in another browser tab before verification finished.',
    },
  },
} as const satisfies Record<string, U2EntryView>;

export type U2FixtureId = keyof typeof U2_ENTRY_FIXTURES;

export const U2_WELCOME_FIXTURES = {
  newVisitor: U2_ENTRY_FIXTURES.newVisitor.view,
  returningEmpty: U2_ENTRY_FIXTURES.returningEmpty.view,
  returningActive: U2_ENTRY_FIXTURES.returningActive.view,
  loading: U2_ENTRY_FIXTURES.loading.view,
  retryError: U2_ENTRY_FIXTURES.retryError.view,
} satisfies Record<string, WelcomeScreenView>;

export const U2_RECOVERY_FIXTURES = {
  signInHandoff: U2_ENTRY_FIXTURES.signInHandoff.view,
  wrongInbox: U2_ENTRY_FIXTURES.wrongInbox.view,
  quotaCooldown: U2_ENTRY_FIXTURES.quotaCooldown.view,
  expiredSession: U2_ENTRY_FIXTURES.expiredSession.view,
} satisfies Record<string, SignInRecoveryView>;
