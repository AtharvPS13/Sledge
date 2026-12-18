import unittest
from datetime import datetime, timezone
from replay import frames


class ReleaseEvidence(unittest.TestCase):
    def test_redacted_replay_fails_closed(self):
        valid = {"from": 1, "refusal": "ConditionalCheckFailed", "fence": "repairing",
                 "to": 2, "survivors": 4, "rollback": "pending"}
        now = datetime(2026, 12, 18, 20, tzinfo=timezone.utc)
        lines = frames(valid, "a" * 40, "b" * 40, now)
        self.assertIn("ConditionalCheckFailed", lines[3])
        self.assertIn("2026-12-19 01:30 IST", lines[-1])
        for patch in ({"subject": "private"}, {"refusal": None}, {"to": 1}, {"from": True}, {"rollback": "active"}):
            with self.assertRaisesRegex(ValueError, "^Unexpected replay result$"):
                frames({**valid, **patch}, "a" * 40, "b" * 40, now)
        with self.assertRaisesRegex(ValueError, "^Invalid release commit$"):
            frames(valid, "private", "b" * 40, now)
