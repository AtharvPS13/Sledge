"""Generate narrowed, review-only IAM documents from IAM Policy Autopilot output.

Never attaches or creates a role. Account, key, table and stack are explicit.
"""
import argparse
import json
import re
from pathlib import Path


def actions(baseline):
    return {a for p in baseline["Policies"] for s in p["Policy"]["Statement"]
            for a in s["Action"] if s["Effect"] == "Allow"}


def candidates(api, publisher, account, region, table, stack, parameter, kms_key):
    if not re.fullmatch(r"\d{12}", account) or region != "ap-south-1":
        raise ValueError("Explicit staging account and ap-south-1 required")
    if not re.fullmatch(r"[A-Za-z0-9_.-]{3,255}", table) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9-]{0,79}", stack):
        raise ValueError("Invalid resource name")
    if not re.fullmatch(r"/sledge/[a-z0-9-]+/invite-mac", parameter):
        raise ValueError("Invalid invite parameter")
    if not re.fullmatch(r"[0-9a-f-]{36}|mrk-[0-9a-f]{32}", kms_key):
        raise ValueError("A customer-managed KMS key ID is required")
    prefix = f"arn:aws:"
    db = f"{prefix}dynamodb:{region}:{account}:table/{table}"
    param = f"{prefix}ssm:{region}:{account}:parameter{parameter}"
    kms = f"{prefix}kms:{region}:{account}:key/{kms_key}"
    api_actions, pub_actions = actions(api), actions(publisher)

    def selected(source, required):
        if not set(required) <= source:
            raise ValueError("Autopilot baseline lacks required actions; inspect code and regenerate")
        return sorted(required)

    def statement(action, resource, condition=None):
        result = {"Effect": "Allow", "Action": action, "Resource": resource}
        if condition:
            result["Condition"] = condition
        return result

    def logs(suffix):
        return statement(["logs:CreateLogStream", "logs:PutLogEvents"],
                         f"{prefix}logs:{region}:{account}:log-group:/aws/lambda/{stack}-{suffix}:log-stream:*")

    def policy(*statements):
        return {"Version": "2012-10-17", "Statement": list(statements)}

    writes = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:ConditionCheckItem"]
    query = selected(api_actions, ["dynamodb:Query"])
    api_policy = policy(
        statement(selected(api_actions, writes + ["dynamodb:UpdateItem"]), db),
        statement(query, db),
        statement(selected(api_actions, ["ssm:GetParameter"]), param),
        statement(selected(api_actions, ["kms:Decrypt"]), kms, {"StringEquals": {
            "kms:ViaService": f"ssm.{region}.amazonaws.com", "kms:EncryptionContext:PARAMETER_ARN": param}}),
        logs("api"))
    # Account deletion deliberately scans the private table. Only this internal role gets Scan.
    maintenance_policy = policy(
        statement(selected(api_actions, writes + ["dynamodb:Scan"]), db),
        statement(query, db + "/index/DueIndex"),
        logs("maintenance"))
    # A publisher worker can only mutate job keys, never a room or profile. Its
    # KEYS_ONLY DueIndex query is isolated to the DUE partition; no base-table Scan/Query.
    publisher_policy = policy(
        statement(selected(pub_actions, ["dynamodb:PutItem", "dynamodb:UpdateItem"]), db,
                  {"ForAllValues:StringLike": {"dynamodb:LeadingKeys": ["J#*"]},
                   "Null": {"dynamodb:LeadingKeys": "false"}}),
        statement(selected(pub_actions, ["dynamodb:Query"]), db + "/index/DueIndex",
                  {"ForAllValues:StringEquals": {"dynamodb:LeadingKeys": ["DUE"]},
                   "Null": {"dynamodb:LeadingKeys": "false"}}),
        logs("publisher"))
    return {"api": api_policy, "maintenance": maintenance_policy, "publisher": publisher_policy}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ("api-baseline", "publisher-baseline", "account", "region", "table", "stack", "parameter", "kms-key", "output"):
        p.add_argument("--" + name, required=True)
    a = p.parse_args()
    output = Path(a.output)
    output.mkdir(parents=True, exist_ok=True)
    for name, doc in candidates(json.loads(Path(a.api_baseline).read_text()), json.loads(Path(a.publisher_baseline).read_text()),
                                a.account, a.region, a.table, a.stack, a.parameter, a.kms_key).items():
        (output / f"{name}.json").write_text(json.dumps(doc, indent=2) + "\n")
    print("Policy was NOT validated — manual review required before attachment")


if __name__ == "__main__":
    main()
