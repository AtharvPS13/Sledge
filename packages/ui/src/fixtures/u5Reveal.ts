import type {
  ReceiptDetailsView,
  RevealLetterView,
  U5RevealView,
} from '../contracts/reveal';

const MONSOON_TERMS = {
  title: 'Monsoon Book Club',
  budgetInr: 700,
  joinByIso: '2026-12-19T14:30:00Z',
  sendByIso: '2026-12-22T12:30:00Z',
  openAtIso: '2026-12-25T04:30:00Z',
  giftMode: 'bought',
  settlementMode: 'solana-devnet-memo',
} as const;

const CHAI_TERMS = {
  title: 'Studio Chai Circle',
  budgetInr: 0,
  joinByIso: '2026-12-20T14:30:00Z',
  sendByIso: '2026-12-24T15:00:00Z',
  openAtIso: '2026-12-26T04:30:00Z',
  giftMode: 'handmade',
  settlementMode: 'server-only',
} as const;

export const U5_REVEAL_FIXTURES = {
  sealed: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-kerala-books',
      terms: MONSOON_TERMS,
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      assignment: {
        kind: 'sealed',
        roundVersion: 1,
        canOpen: true,
        sealedHint:
          'Open only when nobody is looking over your shoulder. You can hide the name again anytime.',
      },
    },
  },
  openV1ServerOnly: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-studio-tea',
      terms: CHAI_TERMS,
      postmarkDateLabel: '24 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      assignment: {
        kind: 'open',
        assignmentId: 'asgn-chai-v1-01',
        roundVersion: 1,
        requiresAck: false,
        recipient: {
          memberId: 'mem-robin',
          displayAlias: 'Velvet Robin',
          greetingLine: 'Across the winter rain,',
        },
        wish: {
          surpriseMe: false,
          likes: ['Hand-stitched tea cozy', 'Cardamom loose-leaf blend'],
          avoid: 'Ceramic mugs',
        },
        receipt: {
          roundVersion: 1,
          verification: {
            kind: 'serverOnly',
            note: 'Recorded privately by the post office server for this exchange.',
          },
          canInspectDetails: true,
        },
      },
    },
  },
  openV1Included: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-kerala-books',
      terms: MONSOON_TERMS,
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      assignment: {
        kind: 'open',
        assignmentId: 'asgn-monsoon-v1-04',
        roundVersion: 1,
        requiresAck: false,
        recipient: {
          memberId: 'mem-cardamom',
          displayAlias: 'Frosty Cardamom',
          greetingLine: 'Dear friend by the lamp,',
        },
        wish: {
          surpriseMe: false,
          likes: ['Hardcover short story collection', 'Filter coffee beans'],
          avoid: 'Scented candles',
        },
        receipt: {
          roundVersion: 1,
          verification: {
            kind: 'included',
            drawNumber: 4,
            networkLabel: 'Solana devnet',
            rootPrefix: '7f3a9c12e4b8',
            checkedAtIso: '2026-12-20T09:15:00Z',
          },
          canInspectDetails: true,
        },
      },
    },
  },
  openV2NeedsAck: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-kerala-books',
      terms: MONSOON_TERMS,
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'playing-host',
      assignment: {
        kind: 'open',
        assignmentId: 'asgn-monsoon-v2-07',
        roundVersion: 2,
        requiresAck: true,
        ackCompleted: false,
        ackSummary:
          'Round version 2 updated the gift schedule. Acknowledge version 2 before buying.',
        recipient: {
          memberId: 'mem-thistle',
          displayAlias: 'Amber Thistle',
          greetingLine: 'Warm postmark greetings,',
        },
        wish: {
          surpriseMe: true,
          likes: ['', ''],
          avoid: '',
        },
        receipt: {
          roundVersion: 2,
          verification: {
            kind: 'included',
            drawNumber: 7,
            networkLabel: 'Solana devnet',
            rootPrefix: '91c4e208b6a1',
            checkedAtIso: '2026-12-20T11:30:00Z',
          },
          canInspectDetails: true,
        },
      },
    },
  },
  staleV1: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-kerala-books',
      terms: MONSOON_TERMS,
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      assignment: {
        kind: 'stale',
        staleVersion: 1,
        latestVersion: 2,
        headline: 'Your earlier letter version is out of date',
        reason:
          'The previous version 1 letter was cleared because the host issued round version 2. Load version 2 before buying any gift.',
      },
    },
  },
  pending: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-kerala-books',
      terms: MONSOON_TERMS,
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      assignment: {
        kind: 'pending',
        roundVersion: 2,
        headline: 'Your letter is being sealed',
        reason:
          'The post office is finishing round version 2 sealing. Check back shortly to open your letter.',
      },
    },
  },
  pausedOffline: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-kerala-books',
      terms: MONSOON_TERMS,
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      assignment: {
        kind: 'paused',
        roundVersion: 1,
        offline: true,
        headline: 'Letter stays sealed while offline',
        reason:
          'Connection to the post office ledger is unavailable right now. Reconnect to open or refresh your assignment.',
      },
    },
  },
  mismatch: {
    screen: 'reveal-letter',
    view: {
      kind: 'reveal-letter',
      roomId: 'room-kerala-books',
      terms: MONSOON_TERMS,
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      assignment: {
        kind: 'mismatch',
        roundVersion: 2,
        verification: {
          kind: 'mismatch',
          drawNumber: 7,
          networkLabel: 'Solana devnet',
          reason:
            'The local round commitment prefix did not match the published devnet memo record.',
          expectedRootPrefix: '91c4e208b6a1',
          observedRootPrefix: '3d08fa77c910',
        },
      },
    },
  },
  receiptChecking: {
    screen: 'receipt-details',
    view: {
      kind: 'receipt-details',
      roomId: 'room-kerala-books',
      roomTitle: 'Monsoon Book Club',
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      assignmentStatus: 'open',
      roundVersion: 2,
      settlementMode: 'solana-devnet-memo',
      networkLabel: 'Solana devnet',
      rootPrefix: '91c4e208b6a1',
      verification: {
        kind: 'checking',
        drawNumber: 7,
        networkLabel: 'Solana devnet',
      },
      localExportAvailable: false,
    },
  },
  receiptIncluded: {
    screen: 'receipt-details',
    view: {
      kind: 'receipt-details',
      roomId: 'room-kerala-books',
      roomTitle: 'Monsoon Book Club',
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      assignmentStatus: 'open',
      roundVersion: 2,
      settlementMode: 'solana-devnet-memo',
      networkLabel: 'Solana devnet',
      rootPrefix: '91c4e208b6a1',
      publicRecordRef: 'memo-tx-5K9mP2xQ8vRt7nW3',
      checkedAtIso: '2026-12-20T11:30:00Z',
      verification: {
        kind: 'included',
        drawNumber: 7,
        networkLabel: 'Solana devnet',
        rootPrefix: '91c4e208b6a1',
        checkedAtIso: '2026-12-20T11:30:00Z',
      },
      localExportAvailable: true,
    },
  },
  receiptHistorical: {
    screen: 'receipt-details',
    view: {
      kind: 'receipt-details',
      roomId: 'room-kerala-books',
      roomTitle: 'Monsoon Book Club',
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      assignmentStatus: 'open',
      roundVersion: 1,
      settlementMode: 'solana-devnet-memo',
      networkLabel: 'Solana devnet',
      rootPrefix: '7f3a9c12e4b8',
      publicRecordRef: 'memo-tx-2H4qN9zL1cXp6wM8',
      checkedAtIso: '2026-12-19T16:40:00Z',
      verification: {
        kind: 'historical',
        drawNumber: 4,
        networkLabel: 'Solana devnet',
        supersededByVersion: 2,
        reason: 'This draw belonged to an earlier version before the room was redrawn.',
      },
      localExportAvailable: true,
    },
  },
  receiptUnavailable: {
    screen: 'receipt-details',
    view: {
      kind: 'receipt-details',
      roomId: 'room-kerala-books',
      roomTitle: 'Monsoon Book Club',
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      assignmentStatus: 'open',
      roundVersion: 2,
      settlementMode: 'solana-devnet-memo',
      networkLabel: 'Solana devnet',
      rootPrefix: '91c4e208b6a1',
      verification: {
        kind: 'unavailable',
        drawNumber: 7,
        networkLabel: 'Solana devnet',
        reason: 'The public commitment ledger could not be reached from this device.',
        retryable: true,
      },
      localExportAvailable: true,
    },
  },
  receiptMismatch: {
    screen: 'receipt-details',
    view: {
      kind: 'receipt-details',
      roomId: 'room-kerala-books',
      roomTitle: 'Monsoon Book Club',
      postmarkDateLabel: '22 DEC',
      viewerAlias: 'Cedar Sparrow',
      assignmentStatus: 'open',
      roundVersion: 2,
      settlementMode: 'solana-devnet-memo',
      networkLabel: 'Solana devnet',
      rootPrefix: '91c4e208b6a1',
      publicRecordRef: 'memo-tx-5K9mP2xQ8vRt7nW3',
      checkedAtIso: '2026-12-20T12:05:00Z',
      verification: {
        kind: 'mismatch',
        drawNumber: 7,
        networkLabel: 'Solana devnet',
        reason:
          'The published commitment prefix does not match your letter record. Report this incident to the host.',
        expectedRootPrefix: '91c4e208b6a1',
        observedRootPrefix: '3d08fa77c910',
      },
      localExportAvailable: false,
    },
  },
  receiptServerOnly: {
    screen: 'receipt-details',
    view: {
      kind: 'receipt-details',
      roomId: 'room-studio-tea',
      roomTitle: 'Studio Chai Circle',
      postmarkDateLabel: '24 DEC',
      viewerAlias: 'Cedar Sparrow',
      assignmentStatus: 'open',
      roundVersion: 1,
      settlementMode: 'server-only',
      networkLabel: 'Post office server only',
      checkedAtIso: '2026-12-20T10:00:00Z',
      verification: {
        kind: 'serverOnly',
        note: 'This room selected server-only draw records without a public memo.',
      },
      localExportAvailable: false,
    },
  },
} as const satisfies Record<string, U5RevealView>;

export type U5FixtureId = keyof typeof U5_REVEAL_FIXTURES;

export const U5_REVEAL_LETTER_FIXTURES = {
  sealed: U5_REVEAL_FIXTURES.sealed.view,
  openV1ServerOnly: U5_REVEAL_FIXTURES.openV1ServerOnly.view,
  openV1Included: U5_REVEAL_FIXTURES.openV1Included.view,
  openV2NeedsAck: U5_REVEAL_FIXTURES.openV2NeedsAck.view,
  staleV1: U5_REVEAL_FIXTURES.staleV1.view,
  pending: U5_REVEAL_FIXTURES.pending.view,
  pausedOffline: U5_REVEAL_FIXTURES.pausedOffline.view,
  mismatch: U5_REVEAL_FIXTURES.mismatch.view,
} satisfies Record<string, RevealLetterView>;

export const U5_RECEIPT_DETAILS_FIXTURES = {
  receiptChecking: U5_REVEAL_FIXTURES.receiptChecking.view,
  receiptIncluded: U5_REVEAL_FIXTURES.receiptIncluded.view,
  receiptHistorical: U5_REVEAL_FIXTURES.receiptHistorical.view,
  receiptUnavailable: U5_REVEAL_FIXTURES.receiptUnavailable.view,
  receiptMismatch: U5_REVEAL_FIXTURES.receiptMismatch.view,
  receiptServerOnly: U5_REVEAL_FIXTURES.receiptServerOnly.view,
} satisfies Record<string, ReceiptDetailsView>;
