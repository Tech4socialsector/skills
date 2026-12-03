// Unit tests for dashboard-guide/templates/useDashboardFilters.js (copied into gen/ by sync.mjs).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextTick } from 'vue'
import { useDashboardFilters } from '../gen/composables/useDashboardFilters.js'

const units = [{ value: 'N1', region: 'North' }, { value: 'N2', region: 'North' }, { value: 'S1', region: 'South' }]
const make = () =>
  useDashboardFilters(
    { period: ['2026-11-01', '2026-11-26'], region: [], unit: [], status: '' },
    { dependents: { unit: { allowed: (d) => (d.region.length ? units.filter((u) => d.region.includes(u.region)) : units).map((u) => u.value) } } },
  )

test('starts clean', () => {
  const f = make()
  assert.equal(f.isDirty.value, false)
  assert.deepEqual(f.activeKeys.value, [])
})

test('draft changes do not touch applied until apply()', async () => {
  const f = make()
  f.draft.unit = ['N1']
  await nextTick()
  assert.equal(f.isDirty.value, true)
  assert.equal(f.changedCount.value, 1)
  assert.deepEqual(f.applied.value.unit, [])
  f.apply()
  assert.deepEqual(f.applied.value.unit, ['N1'])
  assert.equal(f.isDirty.value, false)
})

test('dependent child drops selections invalid for the new parent', async () => {
  const f = make()
  f.draft.unit = ['N1', 'S1']
  await nextTick()
  f.draft.region = ['North']
  await nextTick()
  await nextTick()
  assert.deepEqual(f.draft.unit, ['N1'])
})

test('apply() with no changes keeps the same applied object (no refetch)', () => {
  const f = make()
  const before = f.applied.value
  f.apply()
  assert.equal(f.applied.value, before)
})

test('clearFilter and reset restore defaults and apply immediately', async () => {
  const f = make()
  f.draft.region = ['North']
  f.apply()
  assert.deepEqual(f.activeKeys.value, ['region'])
  f.clearFilter('region')
  assert.deepEqual(f.applied.value.region, [])
  assert.deepEqual(f.draft.region, [])
  f.draft.status = 'Open'
  f.reset()
  await nextTick()
  assert.equal(f.isDirty.value, false)
  assert.equal(f.draft.status, '')
})
