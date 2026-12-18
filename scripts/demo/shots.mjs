// Seconds, scene, headline, two spoken cues separated by |, optional evidence card.
const journey = [
  [7, 'exitPrompt', 'One friend drops out.', 'Ten friends drew names. One has to leave.|With two gifts locked in, do we start over?'],
  [8, 'sealed', 'Earlier that week', 'Each friend gets a private letter.|The budget is ₹700, including shipping.'],
  [8, 'openV1Included', 'Open privately', 'Member 8 opens their letter and draws Member 5.|Their wish list stays out of the group chat.'],
  [8, 'purchaseReservedProtected', 'Two gifts protected', 'Member 2 reserves a gift. Member 5 buys one.|Both assignments are protected.'],
  [8, 'exitWithdrawn', 'Member 4 leaves', 'Member 4 confirms they haven’t ordered a gift.|Their access ends and shopping pauses.'],
  [8, 'rule', 'No easy swap', 'The obvious swap breaks a private rule.|Sledge finds the fewest changes that work.', '9 friends remain\n2 protected gifts\n1 blocked swap'],
  [9, 'staleV1', 'The old tab fails', 'Member 8 tries to reserve using the old letter.|The API rejects the request with HTTP 409.'],
  [7, 'revisionReassignedSealed', 'A new envelope', 'The earlier name disappears.|Member 8 opens a fresh letter in private.'],
  [8, 'openV2NeedsAck', 'A new name', 'This time Member 8 draws Member 7.|They must confirm the change before reserving.'],
  [8, 'revisionProtectedUnchanged', 'The gift stays put', 'Member 2 keeps the same recipient.|Both protected gifts survive the repair.'],
  [8, 'summary', 'Seven stay the same', 'Only two of nine givers need a new name.|The host sees a count. The swaps stay private.', '9 active\n7 unchanged\n2 updated'],
]
const fallback = [
  [9, 'protectionHold', 'When a gift is at risk', 'In another room an exit breaks a protected pair.|That room stays on hold. Nobody buys the wrong gift.'],
  [9, 'oracle', 'Why two changes?', 'An independent test checked every candidate.|No valid repair changed fewer than two givers.', '5,040 candidates\n1,016 valid\n4 tied best repairs'],
]
const witness = [
  [9, 'roots', 'Two linked records', 'We also tested two draws on Solana Devnet.|The second Memo links to the first. Neither names anyone.', 'v1    90825dcf…\nSlot 534422026\n\nv2    00e50f87…\nSlot 534422210'],
  [9, 'proof', 'Proof has a version', 'The browser verified all 19 letters.|All ten old proofs remain valid only for the first draw.', '19 verified\n10 historical\n0 old proofs current'],
]
const ending = [
  [7, 'sam1', 'A separate local test', 'Five friends start a fresh draw.|One leaves while another reserves a gift.'],
  [7, 'sam2', 'The write fails', 'The room revision has changed.|DynamoDB Local rejects the old reservation.'],
  [7, 'sam3', 'Four remain', 'The local worker repairs the draw.|The four remaining friends can continue.'],
  [7, 'sent', 'On its way', 'Back with our nine friends,|Member 8 marks the gift sent.'],
  [7, 'purchaseReceivedComplete', 'Delivered', 'The recipient confirms delivery.|The room closes when every gift arrives.'],
  [5, 'end', 'Sledge', 'Plans change.|The surprise stays.','Winter Hacks\nSledge team\n2026'],
]
export const cuts = { server: [...journey, ...fallback, ...ending], witness: [...journey, ...witness, ...ending] }
