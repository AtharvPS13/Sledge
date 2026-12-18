import type {
  HostRoomView,
  InviteAcceptView,
  TermsEditorView,
  U3RoomView,
} from '../contracts/rooms';

export const U3_ROOM_FIXTURES = {
  termsCreate700: {
    screen: 'terms-editor',
    view: {
      kind: 'terms-editor',
      mode: 'create',
      draft: {
        title: 'Monsoon Book Club',
        budgetInr: 700,
        joinByIso: '2026-12-19T14:30:00Z',
        sendByIso: '2026-12-22T12:30:00Z',
        openAtIso: '2026-12-25T04:30:00Z',
        giftMode: 'bought',
        settlementMode: 'solana-devnet-memo',
        hostMode: 'playing-host',
      },
    },
  },
  termsUnorderedDates: {
    screen: 'terms-editor',
    view: {
      kind: 'terms-editor',
      mode: 'edit',
      roomId: 'room-kerala-books',
      draft: {
        title: 'North Wing Winter Post',
        budgetInr: 500,
        joinByIso: '2026-12-23T14:30:00Z',
        sendByIso: '2026-12-21T12:30:00Z',
        openAtIso: '2026-12-20T04:30:00Z',
        giftMode: 'either',
        settlementMode: 'server-only',
        hostMode: 'playing-host',
      },
    },
  },
  hostEmptyRoster: {
    screen: 'host-room',
    view: {
      kind: 'host-room',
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
      hostMode: 'non-playing-host',
      postmarkDateLabel: '24 DEC',
      admissionsFrozen: false,
      minParticipantsForDraw: 3,
      roster: [],
      invites: [
        {
          inviteId: 'inv-chai-01',
          label: 'Invite #1 · Email-bound slot',
          status: 'unused',
          createdAtIso: '2026-12-17T10:00:00Z',
          expiresAtIso: '2026-12-20T14:30:00Z',
        },
      ],
    },
  },
  hostReadyPlaying: {
    screen: 'host-room',
    view: {
      kind: 'host-room',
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
      hostMode: 'playing-host',
      hostAlias: 'Pine Lantern',
      postmarkDateLabel: '22 DEC',
      admissionsFrozen: true,
      minParticipantsForDraw: 3,
      roster: [
        {
          memberId: 'mem-1',
          displayAlias: 'Pine Lantern',
          role: 'playing-host',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed for the draw.',
        },
        {
          memberId: 'mem-2',
          displayAlias: 'Cedar Sparrow',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed for the draw.',
        },
        {
          memberId: 'mem-3',
          displayAlias: 'Velvet Robin',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed for the draw.',
        },
        {
          memberId: 'mem-4',
          displayAlias: 'Frosty Cardamom',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed for the draw.',
        },
      ],
      invites: [
        {
          inviteId: 'inv-book-01',
          label: 'Invite #1 · Extra guest slot',
          status: 'revoked',
          createdAtIso: '2026-12-16T08:00:00Z',
          expiresAtIso: '2026-12-19T14:30:00Z',
          revokedAtIso: '2026-12-18T09:15:00Z',
        },
      ],
    },
  },
  hostCopyFallback: {
    screen: 'host-room',
    view: {
      kind: 'host-room',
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
      hostMode: 'playing-host',
      hostAlias: 'Pine Lantern',
      postmarkDateLabel: '23 DEC',
      admissionsFrozen: false,
      minParticipantsForDraw: 3,
      roster: [
        {
          memberId: 'mem-10',
          displayAlias: 'Pine Lantern',
          role: 'playing-host',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish note sealed for the draw.',
        },
        {
          memberId: 'mem-11',
          displayAlias: 'Amber Thistle',
          role: 'participant',
          readyStatus: 'pending',
          statusVerb: 'Pending',
          statusText: 'Joined; sealing wish note before cutoff.',
        },
      ],
      invites: [
        {
          inviteId: 'inv-fresh-09',
          label: 'Invite #3 · Fresh one-time link',
          shareUrl: 'https://sledge.example/accept/inv-fresh-09-demo-token',
          status: 'unused',
          createdAtIso: '2026-12-17T13:10:00Z',
          expiresAtIso: '2026-12-20T14:30:00Z',
        },
        {
          inviteId: 'inv-old-04',
          label: 'Invite #2 · Replaced link',
          status: 'revoked',
          createdAtIso: '2026-12-16T11:00:00Z',
          expiresAtIso: '2026-12-19T14:30:00Z',
          revokedAtIso: '2026-12-17T12:45:00Z',
        },
      ],
      copyFallback: {
        inviteId: 'inv-fresh-09',
        shareUrl: 'https://sledge.example/accept/inv-fresh-09-demo-token',
        reason:
          'Automatic clipboard copy was blocked by your browser. Copy the one-time invite link manually below.',
      },
    },
  },
  inviteOfferZero: {
    screen: 'invite-accept',
    view: {
      kind: 'offer',
      inviteId: 'inv-zero-01',
      roomId: 'room-studio-tea',
      inviterAlias: 'Asha Menon',
      hostMode: 'non-playing-host',
      signedInAlias: 'Cedar Sparrow',
      signedInInbox: 'cedar.demo@sledge.example',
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
      spotsSummary: 'Room open for joins',
    },
  },
  inviteOffer700: {
    screen: 'invite-accept',
    view: {
      kind: 'offer',
      inviteId: 'inv-700-02',
      roomId: 'room-kerala-books',
      inviterAlias: 'Pine Lantern',
      hostMode: 'playing-host',
      signedInAlias: 'Velvet Robin',
      signedInInbox: 'robin.demo@sledge.example',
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
      spotsSummary: '3 spots left before freeze',
    },
  },
  inviteFullRoom: {
    screen: 'invite-accept',
    view: {
      kind: 'full-room',
      roomTitle: 'Monsoon Book Club',
      capacitySummary: 'This room has reached capacity or its host has frozen admissions.',
    },
  },
  inviteRevoked: {
    screen: 'invite-accept',
    view: {
      kind: 'revoked',
      reason: 'The host revoked this invitation before it was accepted.',
    },
  },
  inviteUnavailable: {
    screen: 'invite-accept',
    view: {
      kind: 'unavailable',
      headline: 'This invitation could not be opened',
      reason: 'The invite link may have expired or does not exist.',
      retryable: true,
    },
  },
  inviteWrongInbox: {
    screen: 'invite-accept',
    view: {
      kind: 'wrong-inbox',
      signedInInbox: 'work.desk@sledge.example',
      reason: 'This invite belongs to a different verified inbox.',
    },
  },
} as const satisfies Record<string, U3RoomView>;

export type U3FixtureId = keyof typeof U3_ROOM_FIXTURES;

export const U3_TERMS_EDITOR_FIXTURES = {
  termsCreate700: U3_ROOM_FIXTURES.termsCreate700.view,
  termsUnorderedDates: U3_ROOM_FIXTURES.termsUnorderedDates.view,
} satisfies Record<string, TermsEditorView>;

export const U3_HOST_ROOM_FIXTURES = {
  hostEmptyRoster: U3_ROOM_FIXTURES.hostEmptyRoster.view,
  hostReadyPlaying: U3_ROOM_FIXTURES.hostReadyPlaying.view,
  hostCopyFallback: U3_ROOM_FIXTURES.hostCopyFallback.view,
} satisfies Record<string, HostRoomView>;

export const U3_INVITE_ACCEPT_FIXTURES = {
  inviteOfferZero: U3_ROOM_FIXTURES.inviteOfferZero.view,
  inviteOffer700: U3_ROOM_FIXTURES.inviteOffer700.view,
  inviteFullRoom: U3_ROOM_FIXTURES.inviteFullRoom.view,
  inviteRevoked: U3_ROOM_FIXTURES.inviteRevoked.view,
  inviteUnavailable: U3_ROOM_FIXTURES.inviteUnavailable.view,
  inviteWrongInbox: U3_ROOM_FIXTURES.inviteWrongInbox.view,
} satisfies Record<string, InviteAcceptView>;
