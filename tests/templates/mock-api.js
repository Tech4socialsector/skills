// Mock Frappe backend for the template tests: answers /api/v2/method/myapp.api.* with the
// response shapes the templates expect, and records every call for the e2e assertions.
const units = [
  { label: 'North-1', value: 'North-1', region: 'North' },
  { label: 'North-2', value: 'North-2', region: 'North' },
  { label: 'South-1', value: 'South-1', region: 'South' },
]
const row = (i) => ({ name: `SR-${String(i).padStart(4, '0')}`, subject: `Request ${i}`, region: 'North', unit: 'North-1', status: i % 2 ? 'Open' : 'Pending', due_date: `2026-11-0${1 + (i % 9)}`, creation: '2026-11-01' })
export const calls = []

export function mockApi() {
  const handler = (req, res, next) => {
    if (req.url === '/__calls') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(calls)) }
    if (!req.url.startsWith('/api/v2/method/myapp.api.')) return next()
    const url = new URL(req.url, 'http://x')
    const m = url.pathname.split('.').pop()
    calls.push({ method: m, filters: url.searchParams.get('filters'), start: url.searchParams.get('start') })
    let data
    if (m === 'get_filter_options') data = { regions: [{ label: 'North', value: 'North' }, { label: 'South', value: 'South' }], units, statuses: ['Open', 'Pending', 'Completed'].map((s) => ({ label: s, value: s })) }
    else if (m === 'get_dashboard') data = { as_of: '2026-11-26 10:42:00', kpis: { total: 1240, completion_rate: 92.4, pending: 38, overdue: 6 }, by_status: [{ status: 'Completed', count: 1146 }, { status: 'Pending', count: 38 }, { status: 'Open', count: 56 }], by_unit: units.map((u, i) => ({ unit: u.value, count: 500 - i * 120 })), action_rows: [1, 2, 3].map(row), action_total: 6, can_export: true }
    else if (m === 'get_drilldown') { const start = +(url.searchParams.get('start') || 0); data = { rows: Array.from({ length: 50 }, (_, i) => row(start + i + 1)), total: 120 } }
    else { res.statusCode = 404; return res.end('{}') }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ data }))
  }
  return { name: 'mock-api', configureServer(s) { s.middlewares.use(handler) }, configurePreviewServer(s) { s.middlewares.use(handler) } }
}
