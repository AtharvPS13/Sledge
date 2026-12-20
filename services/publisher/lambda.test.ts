import assert from 'node:assert/strict'
import test from 'node:test'
import { publish, publisherSettings } from './lambda.ts'

test('publisher requires an explicitly pinned destination and rejects local AWS overrides', () => {
  const env = {
    STAGE: 'staging',
    TABLE_NAME: 'sledge-fixture',
    PUBLISHER_KEY_ARN: 'arn:aws:kms:us-east-1:123456789012:key/87654321-abcd-4321-abcd-123456789abc',
    PUBLISHER_ADDRESS: '11111111111111111111111111111111',
  }
  assert.equal(publisherSettings(env).publisher, env.PUBLISHER_ADDRESS)
  for (const patch of [{ STAGE: 'local' }, { DDB_ENDPOINT: '' }, { AWS_ENDPOINT_URL_KMS: '' },
    { FIXTURE_NAMESPACE: 'test' }, { PUBLISHER_ADDRESS: 'invalid' }, { PUBLISHER_KEY_ARN: '' }]) {
    assert.throws(() => publisherSettings({ ...env, ...patch }))
  }
})

test('publisher never accepts HTTP input or an externally supplied job', async () => {
  for (const event of [null, { kind: 'maintenance' }, { kind: 'publish-devnet', job: 'client data' },
    { httpMethod: 'POST', body: '{"kind":"publish-devnet"}' }]) {
    await assert.rejects(publish(event, { getRemainingTimeInMillis: () => 25000 }), /Invalid publisher event/)
  }
})
