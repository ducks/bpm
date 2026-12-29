import assert from 'node:assert/strict'

// The worker may reorder tests. Equal totals alone cannot identify a suite.
function suite(record) {
  return record.choices.map(({ id, name, cone }) => {
    for (const value of [id, name, cone]) assert(typeof value === 'string' && value.length)
    return JSON.stringify([id, name, cone])
  }).sort()
}

export function checkSuite(discovery, result) {
  assert(result.compiler_hash && result.compiler_hash === discovery.compiler_hash)
  assert(result.head && result.head === discovery.head)
  assert.equal(discovery.choices.length, discovery.listed)
  assert.deepEqual(suite(result), suite(discovery))
}
