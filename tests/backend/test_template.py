"""B1 contract checks in addition to SAM syntax and resource linting."""

import unittest
from pathlib import Path

import yaml


class TemplateLoader(yaml.SafeLoader):
    pass


TemplateLoader.add_constructor("!Ref", lambda loader, node: {"Ref": loader.construct_scalar(node)})
template = yaml.load((Path(__file__).parents[2] / "infra/template.yaml").read_text(), TemplateLoader)
table = template["Resources"]["SledgeTable"]
properties = table["Properties"]


class TableContract(unittest.TestCase):
    def test_primary_keys_and_billing(self):
        self.assertEqual(table["Type"], "AWS::DynamoDB::Table")
        self.assertEqual(properties["BillingMode"], "PAY_PER_REQUEST")
        self.assertEqual(properties["KeySchema"], [
            {"AttributeName": "PK", "KeyType": "HASH"},
            {"AttributeName": "SK", "KeyType": "RANGE"},
        ])
        self.assertCountEqual(properties["AttributeDefinitions"], [
            {"AttributeName": name, "AttributeType": "S"} for name in ("PK", "SK", "duePK", "dueSK")
        ])
        self.assertEqual(template["Outputs"]["TableName"]["Value"], {"Ref": "SledgeTable"})

    def test_due_index_exposes_keys_only(self):
        index, = properties["GlobalSecondaryIndexes"]
        self.assertEqual(index["IndexName"], "DueIndex")
        self.assertEqual(template["Outputs"]["DueIndexName"]["Value"], index["IndexName"])
        self.assertEqual(index["KeySchema"], [
            {"AttributeName": "duePK", "KeyType": "HASH"},
            {"AttributeName": "dueSK", "KeyType": "RANGE"},
        ])
        self.assertEqual(index["Projection"], {"ProjectionType": "KEYS_ONLY"})

    def test_expiry_and_encryption(self):
        self.assertEqual(properties["TimeToLiveSpecification"], {
            "AttributeName": "purgeAtEpoch", "Enabled": True,
        })
        self.assertIs(properties["SSESpecification"]["SSEEnabled"], True)
