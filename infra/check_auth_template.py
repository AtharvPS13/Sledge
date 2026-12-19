"""Offline managed sign-in checks using the SAM CLI's CloudFormation parser."""

from pathlib import Path

from samtranslator.yaml_helper import yaml_parse


template = yaml_parse(Path(__file__).with_name("auth.yaml").read_text())
signup = template["Parameters"]["EnableEmailSignup"]
assert signup["Default"] == "false"
assert set(signup["AllowedValues"]) == {"false", "true"}

pool = template["Resources"]["Pool"]["Properties"]
condition, when_true, when_false = pool["AdminCreateUserConfig"]["AllowAdminCreateUserOnly"]["Fn::If"]
reference, enabled_value = template["Conditions"][condition]["Fn::Equals"]
assert reference == {"Ref": "EnableEmailSignup"}
for value, expected in (("false", True), ("true", False)):
    admin_only = when_true if value == enabled_value else when_false
    assert admin_only is expected, f"Unexpected registration policy for EnableEmailSignup={value}"

assert pool["UsernameAttributes"] == pool["AutoVerifiedAttributes"] == ["email"]
assert any(field["Name"] == "email" and field["Required"] is True for field in pool["Schema"])
client = template["Resources"]["Client"]["Properties"]
assert client["GenerateSecret"] is False
assert "email_verified" in client["ReadAttributes"]
assert client["WriteAttributes"] == ["email"]
assert client["CallbackURLs"] == [{"Ref": "CallbackUrl"}]
assert client["LogoutURLs"] == [{"Ref": "LogoutUrl"}]
assert template["Resources"]["Domain"]["Properties"]["Domain"] == {"Ref": "DomainPrefix"}
