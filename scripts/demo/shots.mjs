// Seconds, scene, headline, spoken caption, optional evidence card.
const journey = [
  [7, 'exitPrompt', 'One friend drops out.', 'Ten friends drew names. Two gifts are protected. Does everyone have to start over?'],
  [8, 'sealed', 'Before anyone left', 'Member 8 opens a private letter. The group agreed on ₹700 including shipping.'],
  [8, 'openV1Included', 'The first name', 'Member 8 drew Member 5. Only the giver sees this wish list.'],
  [8, 'purchaseReservedProtected', 'Protect before paying', 'Member 2 reserves a gift. Member 5 has already bought one. Both assignments must stay put.'],
  [8, 'exitWithdrawn', 'Member 4 leaves', 'Member 4 confirms they have no order. Their access ends and shopping pauses.'],
  [8, 'rule', 'A shortcut fails', 'Connecting the two loose ends would break a private rule. Sledge looks for the smallest legal change.', '9 friends remain\n2 protected gifts\n1 blocked shortcut'],
  [9, 'staleV1', 'The old tab fails', 'Member 8 tries to reserve with the old letter. The signed HTTP test returns 409 and refuses the order.'],
  [7, 'revisionReassignedSealed', 'A new envelope', 'The earlier name disappears. Member 8 must open the replacement privately.'],
  [8, 'openV2NeedsAck', 'Check again', 'Member 8 now draws Member 7. A new acknowledgement is required before reserving.'],
  [8, 'revisionProtectedUnchanged', 'The gift stays put', 'Member 2 keeps the same recipient. Both protected assignments survive the repair.'],
  [8, 'summary', 'Seven stay the same', 'Only two of nine givers change. The host sees the room count without a list of swaps.', '9 active\n7 unchanged\n2 updated'],
]
const fallback = [
  [9, 'protectionHold', 'When repair is unsafe', 'In a separate test, a protected pair would break. The room stays on hold.'],
  [9, 'oracle', 'Why two changes?', 'An independent test checked every candidate. No valid repair changed fewer than two givers.', '5,040 candidates\n1,016 valid\n4 tied best repairs'],
]
const witness = [
  [9, 'roots', 'Two public records', 'A separate synthetic Devnet rehearsal linked the second record to the first. The public Memos contain no names.', 'v1   90825dcf…\nv2   00e50f87…\nBoth finalized'],
  [9, 'proof', 'Old proof, old letter', 'The browser verified every letter. The old proofs still describe version one. None can authorize a new purchase.', '19 proofs checked\n10 historical\n0 old proofs current'],
]
const ending = [
  [7, 'sam1', 'A separate local run', 'Here five people start a fresh draw. A withdrawal races a reservation inside a local Lambda invocation.'],
  [7, 'sam2', 'DynamoDB refuses', 'The write depends on the original revision. DynamoDB Local refuses the stale write.'],
  [7, 'sam3', 'Four remain', 'The local worker repairs the draw. Version two becomes active with four people.'],
  [7, 'sent', 'On its way', 'Back in the nine-person story, Member 8 marks the gift sent.'],
  [7, 'purchaseReceivedComplete', 'Delivered', 'The recipient confirms delivery. When every gift is received the room closes.'],
  [5, 'end', 'Sledge', 'Private gift exchanges that survive a change of plans.', 'Winter Hacks\nSledge team\nRehearsal cut'],
]
export const cuts = { server: [...journey, ...fallback, ...ending], witness: [...journey, ...witness, ...ending] }
