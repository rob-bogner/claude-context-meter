import type { Register, SessionUsage } from 'claude-code'

// The IDE extensions draw no status line, so src/sensor.py never runs there and the Stop hook knows neither the
// window nor the subscription usage. The engine hands a mod the same figures: this one passes them to the sensor in
// the status line's own format, so the state file keeps a single author.

/** The status line's stdin JSON, as far as the sensor reads it. Figures the engine lacks stay absent. */
export function statusInput(sessionId: string, usage: SessionUsage, model: string, version: string, cwd: string) {
  const limits: Record<string, { used_percentage: number; resets_at?: number }> = {}
  for (const l of usage.rateLimits) {
    const at = l.resetsAt === undefined ? NaN : Date.parse(l.resetsAt)
    limits[l.kind] = { used_percentage: l.percentUsed, ...(Number.isNaN(at) ? {} : { resets_at: Math.floor(at / 1000) }) }
  }
  return {
    session_id: sessionId,
    context_window: {
      context_window_size: usage.context.window,
      total_input_tokens: usage.context.tokens,
      used_percentage: usage.context.percent,
    },
    model: { id: model },
    cost: { total_cost_usd: usage.cost?.usd },
    rate_limits: limits,
    version,
    cwd,
  }
}

export const register: Register = (on) => {
  // Hooks modules run above the settings hooks, so the file is written before the meter's Stop hook reads it.
  on('classic.Stop', async ($, e, next) => {
    try {
      const [usage, model, { version }] = await Promise.all([$.session.usage(), $.session.model(), $.session.version()])
      await $.process.run(['python3', `${$.plugin.root}/src/sensor.py`], {
        stdin: JSON.stringify(statusInput(e.session_id, usage, model, version, e.cwd)),
        timeoutMs: 3000,
      })
    } catch (error) {
      // The meter falls back to its own cascade; a failed reading must never hold up the turn.
      $.ui.log(`sensor not fed: ${String(error)}`, { to: 'debug' })
    }
    return next(e)
  })
}
