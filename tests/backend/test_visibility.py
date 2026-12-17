"""Exercise the proposed D3 examples for #9, independently of D2's eventual parser."""

import json
import unittest
from copy import deepcopy
from pathlib import Path

CASES = json.loads(Path(__file__).with_name("visibility_cases.json").read_text())


def check_fragments(test, examples):
    seats = examples["seats"]
    fragments = examples["roomFragments"]
    test.assertEqual(fragments["nonPlayingHost"], {"self": {"seat": None}, "readiness": seats})
    for row in seats:
        test.assertEqual(set(row), {"seat", "display", "ready"})
    # The picker excludes the viewer and peer readiness. Only Pine's own draft is visible.
    test.assertEqual(fragments["participant"], {
        "self": {"seat": "s_A"},
        "roster": [{"seat": s["seat"], "display": s["display"]} for s in seats if s["seat"] != "s_A"],
        "ownDraft": {"wish": ["A notebook"], "avoidSeatIds": ["s_C"]},
    })
    incoming = fragments["incomingSent"]
    test.assertEqual(set(incoming), {"version", "incomingRef"})
    test.assertEqual(incoming["version"], 3)
    test.assertEqual(incoming["incomingRef"], "in_Yz0Qvz8m6TkzbWNs")
    letters = examples["nonOpenLetters"]
    test.assertCountEqual([letter["kind"] for letter in letters], ["sealed", "paused", "stale", "gone"])
    for letter in letters:
        test.assertEqual(set(letter), {"kind", "action"})
        test.assertIn(letter["action"], ("open", "retry"))
    denied = examples["denied"]
    test.assertEqual(denied["status"], 404)
    test.assertEqual(set(denied["body"]), {"error", "requestId"})
    test.assertEqual(denied["body"]["error"], {"code": "UNAVAILABLE", "action": "retry"})


class VisibilityExamples(unittest.TestCase):
    def test_minimal_views(self):
        check_fragments(self, CASES)

    def test_reject_injected_private_fields(self):
        for path, field in [
            (("roomFragments", "nonPlayingHost"), "edges"),
            (("roomFragments", "nonPlayingHost"), "ownDraft"),
            (("roomFragments", "participant", "roster", 0), "email"),
            (("roomFragments", "participant", "roster", 0), "avoidSeatIds"),
            (("roomFragments", "participant"), "unknown"),
            (("roomFragments", "incomingSent"), "giverId"),
            (("denied", "body", "error"), "roomId"),
        ] + [(("nonOpenLetters", i), key) for i in range(4) for key in ("recipient", "witness")]:
            with self.subTest(path=path, field=field):
                examples = deepcopy(CASES)
                target = examples
                for key in path:
                    target = target[key]
                target[field] = "private"
                with self.assertRaises(AssertionError):
                    check_fragments(self, examples)

    def test_witness_requires_every_gate(self):
        # One valid control, then change exactly one condition at a time.
        cases = CASES["witnessCases"]
        control = {"viewer": "s_A", "opened": True, "active": True, "version": 3, "assignmentId": "edge_K"}
        self.assertEqual(cases[0], {**control, "allow": True})
        exercised = []
        for case in cases[1:]:
            self.assertIs(case["allow"], False)
            different = [key for key, value in control.items() if case[key] != value]
            self.assertEqual(len(different), 1)
            exercised.extend(different)
        self.assertCountEqual(exercised, control.keys())
