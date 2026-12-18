import type {
  U4WishWaitView,
  WaitingProgressView,
  WishVetoView,
} from '../contracts/wishWait';

export const U4_WISH_WAIT_FIXTURES = {
  wishEditorDefault: {
    screen: 'wish-veto',
    view: {
      kind: 'wish-editor',
      roomId: 'room-kerala-books',
      rosterEpoch: 2,
      terms: {
        title: 'Monsoon Book Club',
        budgetInr: 700,
        joinByIso: '2026-12-19T14:30:00Z',
        sendByIso: '2026-12-22T12:30:00Z',
        openAtIso: '2026-12-25T04:30:00Z',
        giftMode: 'bought',
        settlementMode: 'solana-devnet-memo',
      },
      postmarkDateLabel: '22 DEC',
      viewerMemberId: 'mem-2',
      viewerAlias: 'Cedar Sparrow',
      viewerRole: 'participant',
      isReady: false,
      draft: {
        wish: {
          surpriseMe: false,
          likes: ['Filter coffee beans', 'Hardcover short stories'],
          avoid: 'Scented candles',
        },
        excludedMemberIds: ['mem-3'],
      },
      rosterSeats: [
        { memberId: 'mem-1', displayAlias: 'Pine Lantern', role: 'playing-host' },
        { memberId: 'mem-2', displayAlias: 'Cedar Sparrow', role: 'participant' },
        { memberId: 'mem-3', displayAlias: 'Velvet Robin', role: 'participant' },
        { memberId: 'mem-4', displayAlias: 'Frosty Cardamom', role: 'participant' },
      ],
    },
  },
  wishEditorRosterChanged: {
    screen: 'wish-veto',
    view: {
      kind: 'wish-editor',
      roomId: 'room-hostel-winter',
      rosterEpoch: 5,
      terms: {
        title: 'North Wing Winter Post',
        budgetInr: 500,
        joinByIso: '2026-12-20T14:30:00Z',
        sendByIso: '2026-12-23T18:29:00Z',
        openAtIso: '2026-12-26T06:00:00Z',
        giftMode: 'either',
        settlementMode: 'server-only',
      },
      postmarkDateLabel: '23 DEC',
      viewerMemberId: 'mem-11',
      viewerAlias: 'Amber Thistle',
      viewerRole: 'participant',
      isReady: false,
      draft: {
        wish: {
          surpriseMe: true,
          likes: ['', ''],
          avoid: '',
        },
        excludedMemberIds: [],
      },
      rosterSeats: [
        { memberId: 'mem-10', displayAlias: 'Pine Lantern', role: 'playing-host' },
        { memberId: 'mem-11', displayAlias: 'Amber Thistle', role: 'participant' },
        { memberId: 'mem-12', displayAlias: 'Copper Starling', role: 'participant' },
        { memberId: 'mem-13', displayAlias: 'Silver Jasmine', role: 'participant' },
      ],
      rosterChanged: {
        headline: 'Room membership changed since your last confirmation.',
        message:
          'Review your exclusion picks and confirm ready again so your seat counts toward the draw.',
      },
    },
  },
  wishEditorLongMultilingualAliases: {
    screen: 'wish-veto',
    view: {
      kind: 'wish-editor',
      roomId: 'room-multilingual-post',
      rosterEpoch: 4,
      terms: {
        title: 'Coastal Winter Letter Circle',
        budgetInr: 0,
        joinByIso: '2026-12-21T14:30:00Z',
        sendByIso: '2026-12-24T15:00:00Z',
        openAtIso: '2026-12-27T04:30:00Z',
        giftMode: 'handmade',
        settlementMode: 'server-only',
      },
      postmarkDateLabel: '24 DEC',
      viewerMemberId: 'mem-ml-1',
      viewerAlias: 'Thiruvananthapuram-Venkateshwaran · Åsa Østergaard',
      viewerRole: 'playing-host',
      isReady: true,
      draft: {
        wish: {
          surpriseMe: false,
          likes: ['Handwritten Malayalam postcard or bookmark', 'Home-roasted spice blend'],
          avoid: 'Plastic trinkets',
        },
        excludedMemberIds: ['mem-ml-2'],
      },
      rosterSeats: [
        {
          memberId: 'mem-ml-1',
          displayAlias: 'Thiruvananthapuram-Venkateshwaran · Åsa Østergaard',
          role: 'playing-host',
        },
        {
          memberId: 'mem-ml-2',
          displayAlias: 'திருவனந்தபுரம்-மலர்விழி · Björn Lindqvist-Sørensen',
          role: 'participant',
        },
        {
          memberId: 'mem-ml-3',
          displayAlias: 'മലയാളം-ചങ്ങമ്പുഴകൃഷ്ണൻ · Ægir Þórsson',
          role: 'participant',
        },
        {
          memberId: 'mem-ml-4',
          displayAlias: 'श्रीनिवासरामानुजन · Claire-Élodie Beauregard',
          role: 'participant',
        },
      ],
    },
  },
  waitingReady9of10: {
    screen: 'waiting-progress',
    view: {
      kind: 'waiting',
      roomId: 'room-december-post',
      terms: {
        title: 'December Post Office Exchange',
        budgetInr: 700,
        joinByIso: '2026-12-19T14:30:00Z',
        sendByIso: '2026-12-22T12:30:00Z',
        openAtIso: '2026-12-25T04:30:00Z',
        giftMode: 'bought',
        settlementMode: 'solana-devnet-memo',
      },
      postmarkDateLabel: '22 DEC',
      hostMode: 'playing-host',
      viewerRole: 'participant',
      viewerAlias: 'Cedar Sparrow',
      summary: { activeCount: 10, readyCount: 9 },
      admissionsFrozen: false,
      deadlineReached: true,
      progressSummary:
        '9 of 10 active participants have confirmed ready. Waiting on the final seat before the host runs the draw.',
    },
  },
  waitingSealing: {
    screen: 'waiting-progress',
    view: {
      kind: 'sealing',
      roomId: 'room-kerala-books',
      terms: {
        title: 'Monsoon Book Club',
        budgetInr: 700,
        joinByIso: '2026-12-19T14:30:00Z',
        sendByIso: '2026-12-22T12:30:00Z',
        openAtIso: '2026-12-25T04:30:00Z',
        giftMode: 'bought',
        settlementMode: 'solana-devnet-memo',
      },
      postmarkDateLabel: '22 DEC',
      hostMode: 'playing-host',
      viewerRole: 'participant',
      viewerAlias: 'Cedar Sparrow',
      summary: { activeCount: 8, readyCount: 8 },
      admissionsFrozen: true,
      stageLabel: 'Sealing letters and publishing the draw commitment…',
      stageDetail:
        'All 8 seats are locked. Individual letters open as soon as the commitment receipt lands.',
      commitmentLabel: 'Solana devnet memo commitment',
    },
  },
  waitingInfeasible: {
    screen: 'waiting-progress',
    view: {
      kind: 'infeasible',
      roomId: 'room-studio-tea',
      terms: {
        title: 'Studio Chai Circle',
        budgetInr: 0,
        joinByIso: '2026-12-20T14:30:00Z',
        sendByIso: '2026-12-24T15:00:00Z',
        openAtIso: '2026-12-26T04:30:00Z',
        giftMode: 'handmade',
        settlementMode: 'server-only',
      },
      postmarkDateLabel: '24 DEC',
      hostMode: 'non-playing-host',
      viewerRole: 'non-playing-host',
      summary: { activeCount: 4, readyCount: 4 },
      roster: [
        {
          memberId: 'mem-1',
          displayAlias: 'Cedar Sparrow',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
        {
          memberId: 'mem-2',
          displayAlias: 'Velvet Robin',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
        {
          memberId: 'mem-3',
          displayAlias: 'Frosty Cardamom',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
        {
          memberId: 'mem-4',
          displayAlias: 'Amber Thistle',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
      ],
      admissionsFrozen: true,
      headline: 'No valid gift draw exists under current room exclusions.',
      neutralReason:
        'All participants are marked ready, but the combined exclusion rules leave no complete assignment.',
      guidance:
        'Reopen wish editing so friends can relax an exclusion, or invite one more participant.',
    },
  },
  waitingForcedHold: {
    screen: 'waiting-progress',
    view: {
      kind: 'forced-hold',
      roomId: 'room-hostel-winter',
      terms: {
        title: 'North Wing Winter Post',
        budgetInr: 500,
        joinByIso: '2026-12-20T14:30:00Z',
        sendByIso: '2026-12-23T18:29:00Z',
        openAtIso: '2026-12-26T06:00:00Z',
        giftMode: 'either',
        settlementMode: 'server-only',
      },
      postmarkDateLabel: '23 DEC',
      hostMode: 'playing-host',
      viewerRole: 'playing-host',
      viewerAlias: 'Pine Lantern',
      summary: { activeCount: 4, readyCount: 4 },
      roster: [
        {
          memberId: 'mem-10',
          displayAlias: 'Pine Lantern',
          role: 'playing-host',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
        {
          memberId: 'mem-11',
          displayAlias: 'Amber Thistle',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
        {
          memberId: 'mem-12',
          displayAlias: 'Copper Starling',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
        {
          memberId: 'mem-13',
          displayAlias: 'Silver Jasmine',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed.',
        },
      ],
      admissionsFrozen: true,
      headline: 'Draw paused to protect assignment privacy.',
      holdReason:
        'Under the current exclusion rules, running the draw would leave a forced pairing pattern.',
      guidance:
        'Reopen wish editing so members can adjust exclusions or invite another participant before drawing again.',
    },
  },
  waitingRetryError: {
    screen: 'waiting-progress',
    view: {
      kind: 'retry-error',
      roomId: 'room-kerala-books',
      headline: 'Could not load waiting room status',
      message:
        'The post office status ledger did not respond in time. No wish notes or exclusions were changed.',
      retryLabel: 'Retry status check',
    },
  },
} as const satisfies Record<string, U4WishWaitView>;

export type U4FixtureId = keyof typeof U4_WISH_WAIT_FIXTURES;

export const U4_WISH_VETO_FIXTURES = {
  wishEditorDefault: U4_WISH_WAIT_FIXTURES.wishEditorDefault.view,
  wishEditorRosterChanged: U4_WISH_WAIT_FIXTURES.wishEditorRosterChanged.view,
  wishEditorLongMultilingualAliases:
    U4_WISH_WAIT_FIXTURES.wishEditorLongMultilingualAliases.view,
} satisfies Record<string, WishVetoView>;

export const U4_WAITING_PROGRESS_FIXTURES = {
  waitingReady9of10: U4_WISH_WAIT_FIXTURES.waitingReady9of10.view,
  waitingSealing: U4_WISH_WAIT_FIXTURES.waitingSealing.view,
  waitingInfeasible: U4_WISH_WAIT_FIXTURES.waitingInfeasible.view,
  waitingForcedHold: U4_WISH_WAIT_FIXTURES.waitingForcedHold.view,
  waitingRetryError: U4_WISH_WAIT_FIXTURES.waitingRetryError.view,
} satisfies Record<string, WaitingProgressView>;
