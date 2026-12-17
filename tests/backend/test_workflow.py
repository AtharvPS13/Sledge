"""Keep the B1 checks attached to the PRs that introduce and update them."""

import unittest
from fnmatch import fnmatchcase
from pathlib import Path

import yaml


class BackendWorkflow(unittest.TestCase):
    def test_fork_pr_triggers(self):
        path = ".github/workflows/backend-b1.yml"
        # BaseLoader keeps the YAML 1.2 key "on" as a string.
        workflow = yaml.load((Path(__file__).parents[2] / path).read_text(), Loader=yaml.BaseLoader)
        events = workflow["on"]
        self.assertNotIn("pull_request_target", events)
        self.assertEqual(workflow["permissions"], {"contents": "read"})
        pr = events["pull_request"]
        defaults = {"opened", "synchronize", "reopened"}
        triggers = set(pr.get("types", defaults))
        self.assertFalse((defaults | {"ready_for_review"}) - triggers)
        for branch in ("main", "feature/11-local-http", "feature/9-backend-visibility", "fix/11-ci"):
            self.assertTrue(any(fnmatchcase(branch, pattern) for pattern in events["push"]["branches"]), branch)
        self.assertCountEqual(events["push"]["paths"], pr["paths"])
        for source in ("infra/**", "tests/backend/**", path):
            self.assertIn(source, pr["paths"])
