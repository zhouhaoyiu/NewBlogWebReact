const { test } = require('node:test')
const assert = require('node:assert/strict')
const { existsSync } = require('node:fs')
const { resolve, sep } = require('node:path')
const { chromium } = require('playwright-core')

test('built blog routes support navigation and returning home', { timeout: 45000 }, async t => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(7000)

  // Serve local files only. Do not contact external services during CI.
  const root = resolve('dist')
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    const path = resolve(root, url.pathname === '/' ? 'index.html' : '.' + url.pathname)
    if (url.origin !== 'http://localhost' || !path.startsWith(root + sep) || !existsSync(path)) {
      return route.abort()
    }
    return route.fulfill({ path })
  })
  await page.goto('http://localhost/')
  await page.waitForURL('**/First')
  const home = page.locator('.FirstText')
  await home.waitFor({ state: 'visible' })
  assert.equal(await page.getByRole('link', { name: '博客首页' }).getAttribute('href'), '/Blog')
  for (const [label, path] of [['关于我', '/AboutMe'], ['小工具', '/LittleTools']]) {
    await page.getByRole('button', { name: label }).click()
    await page.waitForURL('**' + path)
    assert.equal(await home.count(), 0)
  }
  await page.locator('.Author').click()
  await page.waitForURL('**/First')
  await home.waitFor({ state: 'visible' })
  assert.deepEqual(errors, [])
})
