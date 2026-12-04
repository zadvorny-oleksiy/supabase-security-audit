// The main flow still works after all security fixes:
// client → project with a file → invoice → email → public link → paid with a note.
import { expect, test, type Page } from '@playwright/test'

const ALICE = { email: 'alice@clientdesk.test', password: 'alice-demo-pass' }

// The Content Security Policy (vercel.json) applies only on the deployed site. Run with
// E2E_BASE_URL=<site> to check that it blocks nothing the app needs.
const cspViolations: string[] = []
function watchCsp(page: Page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Content Security Policy/.test(msg.text()))
      cspViolations.push(msg.text())
  })
}
test.beforeEach(({ page }) => {
  cspViolations.length = 0
  watchCsp(page)
})
test.afterEach(() => expect(cspViolations).toEqual([]))

test('freelancer bills a client who pays through the public link', async ({ page, browser }) => {
  const run = Date.now()
  const clientName = `E2E Client ${run}`

  await page.goto('/login')
  await page.getByLabel('Email').fill(ALICE.email)
  await page.getByLabel('Password').fill(ALICE.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible()

  // Client
  await page.getByRole('link', { name: 'Clients' }).click()
  await page.getByLabel('Name').fill(clientName)
  await page.getByLabel('Email').fill(`e2e-${run}@example.test`)
  await page.getByRole('button', { name: 'Add client' }).click()
  await expect(page.getByText(clientName)).toBeVisible()

  // Project with a file
  await page.getByRole('link', { name: 'Projects' }).click()
  await page.getByLabel('Title').fill(`E2E Project ${run}`)
  await page.getByLabel('Client').selectOption({ label: clientName })
  await page.getByRole('button', { name: 'Create project' }).click()
  await page.getByRole('link', { name: `E2E Project ${run}` }).click()
  await page.getByLabel('Upload a file').setInputFiles({
    name: 'brief.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Project brief'),
  })
  await expect(page.getByRole('button', { name: 'brief.txt' })).toBeVisible()

  // Invoice
  await page.getByRole('link', { name: 'Invoices' }).click()
  await page.getByLabel('Client').selectOption({ label: clientName })
  await page.getByLabel('Description').fill(`E2E work ${run}`)
  await page.getByLabel('Amount (USD)').fill('123.45')
  await page.getByRole('button', { name: 'Create invoice' }).click()
  await page.getByRole('link', { name: new RegExp(`E2E work ${run}`) }).click()

  await page.getByRole('button', { name: 'Email to client' }).click()
  await expect(page.getByText(`Sent to e2e-${run}@example.test`)).toBeVisible()

  const publicUrl = await page.getByRole('link', { name: /\/i\// }).textContent()
  expect(publicUrl).toMatch(/\/i\/[0-9a-f-]{36}$/)

  // The client opens the link without an account and pays.
  const visitor = await browser.newPage()
  watchCsp(visitor)
  await visitor.goto(publicUrl!)
  await expect(visitor.getByText('$123.45')).toBeVisible()
  await visitor.getByLabel(/Note for the freelancer/).fill('Paid by **bank transfer**')
  await visitor.getByRole('button', { name: 'I have paid this invoice' }).click()
  await expect(visitor.getByText('Thank you, this invoice is paid.')).toBeVisible()

  // The freelancer sees it paid, with the note rendered as Markdown.
  await page.reload()
  await expect(page.getByText('paid', { exact: true })).toBeVisible()
  await expect(page.locator('strong', { hasText: 'bank transfer' })).toBeVisible()
})

test('admin page is closed to regular users', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill(ALICE.email)
  await page.getByLabel('Password').fill(ALICE.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible()
  await page.goto('/admin')
  await expect(page.getByText('This page is for administrators only.')).toBeVisible()
})
