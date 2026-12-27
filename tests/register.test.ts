import { expect, test } from 'claude-code/testing'

import { statusInput } from '../hooks/register'

test('figures arrive in the status line format the sensor reads', async () => {
  const input = statusInput(
    's1',
    {
      startedAt: 0,
      context: { window: 1_000_000, tokens: 80_578, percent: 8 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 6.5, resetsAt: '2026-01-01T00:00:00.000Z' },
        { kind: 'seven_day', percentUsed: 20 },
      ],
      cost: { usd: 0.5 },
    },
    'some-model',
    '1.2.3',
    '/tmp/x',
  )
  expect(input.context_window).toEqual({ context_window_size: 1_000_000, total_input_tokens: 80_578, used_percentage: 8 })
  expect(input.rate_limits).toEqual({
    five_hour: { used_percentage: 6.5, resets_at: 1_767_225_600 },
    seven_day: { used_percentage: 20 },
  })
  expect(input.cost).toEqual({ total_cost_usd: 0.5 })
  expect(input.session_id).toBe('s1')
})

test('without a subscription no limit is made up', async () => {
  const input = statusInput('s1', { startedAt: 0, context: { window: 200_000 }, rateLimits: [] }, 'm', '1', '/tmp/x')
  expect(input.rate_limits).toEqual({})
  expect(input.context_window.total_input_tokens).toBeUndefined()
})
