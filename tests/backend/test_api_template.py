"""Structural review of the staging SAM template and narrowed IAM candidates."""
import importlib.util
import pathlib
import unittest
import yaml

ROOT = pathlib.Path(__file__).parents[2]
class Loader(yaml.SafeLoader):
    pass

def cloudformation(loader, tag, node):
    value = (loader.construct_sequence(node) if isinstance(node, yaml.SequenceNode)
             else loader.construct_scalar(node))
    return {tag: value}
Loader.add_multi_constructor("!", cloudformation)
template = yaml.load((ROOT / "infra/api.yaml").read_text(), Loader=Loader)
spec = importlib.util.spec_from_file_location("iam_review", ROOT / "infra/iam-review.py")
iam = importlib.util.module_from_spec(spec)
spec.loader.exec_module(iam)


def baseline(names):
    return {"Policies": [{"Policy": {"Statement": [{"Effect": "Allow", "Action": names}]}}]}


class ApiAssembly(unittest.TestCase):
    def test_routes_and_private_scheduler(self):
        resources = template["Resources"]
        gateway = resources["Gateway"]["Properties"]
        self.assertEqual(gateway["Auth"]["DefaultAuthorizer"], "Cognito")
        self.assertEqual(gateway["Auth"]["Authorizers"]["Cognito"]["AuthorizationScopes"], ["openid"])
        self.assertEqual(gateway["CorsConfiguration"]["AllowOrigins"], [{"Ref": "AllowedOrigin"}])
        api = resources["ApiFunction"]["Properties"]
        self.assertEqual(api["Role"], {"Ref": "ApiRoleArn"})
        self.assertEqual({name for name, event in api["Events"].items()
                          if event["Properties"].get("Auth", {}).get("Authorizer") == "NONE"}, {"Health", "Preflight"})
        self.assertEqual(api["Events"]["Rooms"]["Properties"]["Path"], "/v1/{proxy+}")
        maintenance = resources["MaintenanceFunction"]["Properties"]
        self.assertEqual(maintenance["Role"], {"Ref": "MaintenanceRoleArn"})
        self.assertEqual(maintenance["Handler"], "handler.maintenance")
        self.assertEqual([v["Type"] for v in maintenance["Events"].values()], ["Schedule"])
        self.assertEqual(maintenance["Events"]["Minute"]["Properties"]["Input"], '{"kind":"maintenance"}')
        self.assertEqual(template["Parameters"]["EnableMaintenance"]["Default"], "false")
        for name in ("ApiLogs", "MaintenanceLogs"):
            self.assertEqual(resources[name]["Properties"]["RetentionInDays"], 7)
        self.assertFalse(any(r["Type"].startswith("AWS::IAM::") for r in resources.values()))

    def test_local_release_cost_and_scheduler_guards(self):
        resources = template["Resources"]
        gateway = resources["Gateway"]["Properties"]
        self.assertEqual(gateway["DefaultRouteSettings"], {"ThrottlingRateLimit": 10, "ThrottlingBurstLimit": 30})
        self.assertEqual(resources["ApiFunction"]["Properties"]["ReservedConcurrentExecutions"], 5)
        maintenance = resources["MaintenanceFunction"]["Properties"]
        self.assertEqual(maintenance["ReservedConcurrentExecutions"], 1)
        minute = maintenance["Events"]["Minute"]["Properties"]
        self.assertNotIn("Enabled", minute)
        self.assertEqual(minute["State"], {"If": ["MaintenanceEnabled", "ENABLED", "DISABLED"]})
        self.assertEqual(template["Conditions"]["MaintenanceEnabled"], {"Equals": [{"Ref": "EnableMaintenance"}, "true"]})
        self.assertEqual(minute["Schedule"], "rate(1 minute)")
        self.assertEqual(minute["RetryPolicy"]["MaximumRetryAttempts"], 0)

    def test_narrowed_candidate_role_isolation(self):
        docs = iam.candidates(
            baseline(["dynamodb:" + a for a in ("GetItem", "PutItem", "DeleteItem", "ConditionCheckItem", "UpdateItem", "Scan", "Query", "WriteDataForReplication")]
                     + ["ssm:GetParameter", "kms:Decrypt"]),
            baseline(["dynamodb:PutItem", "dynamodb:Query", "dynamodb:UpdateItem"]),
            "000000000000", "ap-south-1", "sledge-fixture", "sledge-fixture", "/sledge/staging/invite-mac",
            "00000000-0000-0000-0000-000000000000")
        def permitted(name):
            return {a for s in docs[name]["Statement"] for a in s["Action"]}
        self.assertNotIn("dynamodb:Scan", permitted("api"))
        self.assertIn("dynamodb:Scan", permitted("maintenance"))
        self.assertNotIn("ssm:GetParameter", permitted("maintenance"))
        self.assertNotIn("kms:Decrypt", permitted("maintenance"))
        self.assertEqual(permitted("publisher"), {"dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:Query",
                                                 "logs:CreateLogStream", "logs:PutLogEvents"})
        writes, query, _logs = docs["publisher"]["Statement"]
        self.assertEqual(writes["Condition"]["ForAllValues:StringLike"]["dynamodb:LeadingKeys"], ["J#*"])
        self.assertEqual(query["Condition"]["ForAllValues:StringEquals"]["dynamodb:LeadingKeys"], ["DUE"])
        for s in (writes, query):
            self.assertEqual(s["Condition"]["Null"], {"dynamodb:LeadingKeys": "false"})
        for doc in docs.values():
            for s in doc["Statement"]:
                self.assertNotEqual(s["Resource"], "*")
                self.assertFalse(any("*" in a or "Replication" in a for a in s["Action"]))
