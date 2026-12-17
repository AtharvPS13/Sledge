# D3 review examples for #9

These synthetic examples propose the privacy-sensitive parts of HTTP responses for D2 review. Field names, action strings and the denial code remain open. The fragments omit shared room fields and envelopes. Keep the test inputs (including the seat list and witness cases) out of client responses.

| Example | What the viewer may see |
| --- | --- |
| Participant in confirmation | Other room aliases for the exclusion picker and their own wish and veto draft. Peers get no vetoes, email or account identifiers. |
| Non-playing host | A null seat and readiness by room alias. No personal card, pairings or witnesses. |
| Incoming gift marked sent | Current version and an opaque incoming reference. Never return the giver or use their outgoing assignment ID as the reference. |
| Non-open letter | Only the state and a safe action. No recipient, witness or previous assignment. |
| Outsider | The same unavailable response as a missing room. |

For the private receipt route, the control uses active giver `s_A` after deliberately opening `edge_K` at version 3. Each denial changes one condition. Treat identity, membership, opening and current assignment as server facts. Acknowledgement before spending is a separate check.

Run `python -B -m unittest discover -s tests/backend -p test_visibility.py -v` from the repository root. This checks example consistency and privacy mutations. D2 still needs to parse the agreed examples with the shared schemas. B2 and B4 must exercise real access control against separate sessions.
