// End-to-end tests for the Vue templates (Playwright + Vite dev server + mock backend).
// Dev mode on purpose: it surfaces Vue warnings and the frappe-ui/charts pre-bundling issue.
// PW_CHANNEL=chrome uses an installed Chrome instead of Playwright's Chromium.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
let pass = 0, fail = 0
const ok = (cond, name) => { cond ? pass++ : fail++; console.log(`  ${cond ? 'PASS' : 'FAIL'}  ${name}`) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = await createServer({ root, configFile: join(root, 'vite.config.js'), server: { port: 5199, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://localhost:5199'
const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {})
const problems = []
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
page.on('console', (m) => { if (['warning', 'error'].includes(m.type())) problems.push(`${m.type()}: ${m.text()}`) })
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
page.on('response', (r) => { if (r.status() >= 400) problems.push(`HTTP ${r.status()} ${r.url()}`) })
const calls = async () => (await fetch(`${base}/__calls`)).json()

try {
  console.log('dashboard-guide: DashboardPage.vue')
  await page.goto(base + '/', { waitUntil: 'networkidle' })
  await page.getByText('Overdue requests (6)').waitFor({ timeout: 30000 })
  const text = await page.innerText('body')
  ok(/1,240/.test(text), 'KPI total formatted (1,240)')
  ok(/92\.4/.test(text), 'completion rate shown')
  ok(text.includes('Updated 26 Nov, 10:42'), 'last-updated timestamp shown')
  ok(text.includes('All permitted units'), 'scope sentence shown')
  ok(text.includes('SR-0001'), 'overdue table rows')
  ok((await page.locator('svg, canvas').count()) > 0, 'charts rendered')
  ok((await calls()).filter((c) => c.method === 'get_dashboard').length === 1, 'exactly one get_dashboard on load')

  await page.getByRole('button', { name: 'View Overdue' }).click()
  await page.getByText('120 records').waitFor({ timeout: 10000 })
  ok(true, 'KPI click opens drilldown with total')
  await page.getByRole('dialog').getByRole('button', { name: 'Next' }).click()
  await page.getByText('SR-0051').waitFor({ timeout: 10000 })
  ok((await calls()).some((c) => c.method === 'get_drilldown' && c.start === '50'), 'Next requests start=50 (server paging)')
  await page.keyboard.press('Escape')
  await sleep(300)

  await page.getByRole('button', { name: 'Reset' }).click()
  await sleep(600)
  ok((await calls()).filter((c) => c.method === 'get_dashboard').length === 1, 'Reset at defaults does not refetch')

  await page.setViewportSize({ width: 360, height: 800 })
  await sleep(1200)
  const sw = await page.evaluate(() => document.documentElement.scrollWidth)
  ok(sw <= 360, `no sideways scroll after resizing to 360px (scrollWidth ${sw})`)

  console.log('vue-common-components: DataTable, StatusBadge, SectionCard, EmptyState; vue-architecture: notify')
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(base + '/components', { waitUntil: 'networkidle' })
  await page.getByText('All tasks').waitFor()
  const body = await page.innerText('body')
  ok(['Alpha task', 'Beta task', 'Gamma', '3 of 3 records'].every((s) => body.includes(s)), 'DataTable renders rows + count')
  ok(body.includes('Nothing here') && body.includes('Empty demo'), 'empty states render')
  ok(await page.locator('a[href="/components#T-2"]').count() === 1, 'rowRoute renders rows as links')
  await page.getByPlaceholder('Search').first().fill('alpha')
  await sleep(200)
  ok((await page.innerText('body')).includes('1 of 3 records'), 'search filters rows')
  await page.getByPlaceholder('Search').first().fill('')
  await page.getByRole('button', { name: 'Subject' }).first().click()
  await sleep(200)
  const firstRow = await page.locator('a[href^="/components#"]').first().innerText()
  ok(firstRow.includes('Alpha task'), 'sorting by Subject puts Alpha first')
  ok((await page.locator('#notify-check').innerText()) === 'Server says no', 'notify.errorMessage strips HTML from server messages')
  ok(problems.length === 0, 'no console warnings/errors or failed requests' + (problems.length ? ':\n      ' + problems.join('\n      ') : ''))
} catch (e) {
  ok(false, 'unexpected error: ' + e.message)
} finally {
  await browser.close()
  await server.close()
}
console.log(`\nResult: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
