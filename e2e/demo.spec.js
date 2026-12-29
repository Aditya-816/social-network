import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

test.use({ channel: 'chrome' })

for (const width of [375, 1150]) {
  test('offline board at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 810 })
    await page.goto(pathToFileURL(resolve('public/index.html')).href)
    await page.getByRole('searchbox').fill('duplicate')
    await expect(page.locator('section > article')).toHaveCount(1)
    await page.getByRole('button', { name: 'Reply to Mira' }).click()
    await expect(page.locator('#body')).toBeFocused()
    await page.getByLabel('Display name').fill('Alex')
    await page.locator('#body').fill('<b>Practice</b>')
    await page.getByRole('button', { name: 'Send reply' }).click()
    await expect(page.locator('article article').last()).toContainText('<b>Practice</b>')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.reload()
    await expect(page.locator('article article')).toHaveCount(1)
  })
}

test('drafts stay with their thread and cancel restores the new post', async ({ page }) => {
  await page.goto(pathToFileURL(resolve('public/index.html')).href)
  await page.locator('#body').fill('New post draft')
  await page.getByRole('button', { name: 'Reply to Mira' }).click()
  await expect(page.locator('#body')).toHaveValue('')
  await page.locator('#body').fill('Mira reply draft')
  await page.getByRole('button', { name: 'Reply to Lee' }).click()
  await expect(page.locator('#body')).toHaveValue('')
  await page.locator('#body').fill('Lee reply draft')
  await page.getByRole('button', { name: 'Cancel reply' }).click()
  await expect(page.locator('#body')).toHaveValue('New post draft')
  await expect(page.locator('#prompt')).toHaveText('New post')
  await page.getByRole('button', { name: 'Reply to Mira' }).click()
  await expect(page.locator('#body')).toHaveValue('Mira reply draft')
  await page.getByRole('button', { name: 'Reply to Lee' }).click()
  await expect(page.locator('#body')).toHaveValue('Lee reply draft')
})

test('sending a reply clears only the submitted draft', async ({ page }) => {
  await page.goto(pathToFileURL(resolve('public/index.html')).href)
  await page.locator('#body').fill('New post draft')
  await page.getByRole('button', { name: 'Reply to Mira' }).click()
  await page.locator('#body').fill('Mira reply draft')
  await page.getByRole('button', { name: 'Reply to Lee' }).click()
  await page.locator('#body').fill('Lee reply draft')
  await page.getByRole('button', { name: 'Reply to Mira' }).click()
  await expect(page.locator('#body')).toHaveValue('Mira reply draft')
  await page.getByLabel('Display name').fill('Alex')
  await page.getByRole('button', { name: 'Send reply' }).click()
  await expect(page.locator('article article').last()).toContainText('Mira reply draft')
  await expect(page.locator('#prompt')).toHaveText('New post')
  await expect(page.locator('#body')).toHaveValue('New post draft')
  await page.getByRole('button', { name: 'Reply to Lee' }).click()
  await expect(page.locator('#body')).toHaveValue('Lee reply draft')
  await page.getByRole('button', { name: 'Reply to Mira' }).click()
  await expect(page.locator('#body')).toHaveValue('')
})

test('static demo does not send posts or searches to an API', async ({ page }) => {
  const unexpected = []
  await page.route('**/*', async route => {
    const path = new URL(route.request().url()).pathname
    if (['/index.html', '/style.css', '/app.js'].includes(path)) {
      return route.fulfill({ path: resolve('dist' + path) })
    }
    unexpected.push(path)
    await route.abort()
  })
  await page.goto('https://demo.invalid/index.html')
  await page.getByLabel('Display name').fill('Guest')
  await page.locator('#body').fill('Testing the sample board')
  await page.locator('#submit').click()
  await page.getByRole('searchbox').fill('Testing')
  await expect(page.locator('article')).toHaveText(/Testing the sample board/)
  expect(unexpected).toEqual([])
})

test('export includes the whole matching conversation and excludes unrelated data', async ({ page }) => {
  await page.goto(pathToFileURL(resolve('public/index.html')).href)
  await page.getByRole('searchbox').fill('duplicate')
  await expect(page.locator('section > article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Reply to Mira' }).click()
  await page.getByLabel('Display name').fill('Alex')
  await page.locator('#body').fill('Another reply')
  await page.getByRole('button', { name: 'Send reply' }).click()
  await page.getByRole('searchbox').fill('duplicate')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export conversation by Mira as JSON' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('common-room-thread-2.json')
  const payload = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(payload.version).toBe(1)
  expect(payload.rows.map(row => row.author)).toEqual(['Mira', 'Sam', 'Alex'])
  expect(payload.rows.map(row => row.parent_id)).toEqual([null, 2, 2])
  expect(payload.rows[2].body).toBe('Another reply')
  expect(payload.rows.every(row => typeof row.posted_at === 'string')).toBe(true)
})
