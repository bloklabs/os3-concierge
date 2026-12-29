import { test, expect } from '@playwright/test'

const MISSION_META = 'os3-concierge.missions.identity.v1'
const MISSION_PREFIX = 'os3-concierge.missions.v1.'

async function stubNetwork(page, context, baseURL) {
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === new URL(baseURL).origin ? route.continue() : route.abort()
  )
}

test('place names starting with request words save immediately (signed-out and offline) without starting a mission', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await stubNetwork(page, context, baseURL)
  await page.goto('./')
  const cap = page.getByLabel('Ask Concierge or save a place')
  await expect(cap).toBeVisible()

  // Signed-out online capture: "Book Club Bar" and "Find Me Coffee" save directly as places.
  for (const name of ['Book Club Bar', 'Find Me Coffee', 'Check In Cafe']) {
    await cap.fill(name)
    await expect(page.locator('#capSubmit')).toHaveText('Save')
    await expect(page.locator('#capSavePlace')).toBeHidden()
    await cap.press('Enter')
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }

  // No Concierge mission or sign-in prompt should have been triggered.
  await expect(page.locator('[data-pending] .mission-card')).toHaveCount(0)
  await expect(page.locator('[data-mission]')).toHaveCount(0)
  await expect(page.locator('[data-sign-in]')).toBeHidden()
  const missionState = await page.evaluate(({ META, PREFIX }) => ({
    meta: JSON.parse(localStorage.getItem(META) || 'null'),
    journals: Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)),
  }), { META: MISSION_META, PREFIX: MISSION_PREFIX })
  expect(missionState.meta?.submission ?? null).toBeNull()
  expect(missionState.journals).toEqual([])

  // Offline signed-out capture: place names still save and survive an offline reload.
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await cap.fill('Reserve Wine Bar')
  await cap.press('Enter')
  await expect(page.getByRole('heading', { name: 'Reserve Wine Bar', exact: true })).toBeVisible()

  await page.reload()
  for (const name of ['Book Club Bar', 'Find Me Coffee', 'Check In Cafe', 'Reserve Wine Bar']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('real restaurant requests route to Concierge while Save place lets ambiguous titles save in one tap', async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await stubNetwork(page, context, baseURL)
  await page.goto('./')
  const cap = page.getByLabel('Ask Concierge or save a place')
  await expect(cap).toBeVisible()

  // Edge-case place name with a question mark: button switches to Ask and exposes 1-tap Save place.
  await cap.fill('Why Not?')
  await expect(page.locator('#capSubmit')).toHaveText('Ask')
  await expect(page.locator('#capSavePlace')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await page.locator('#capSavePlace').click()
  await expect(page.getByRole('heading', { name: 'Why Not?', exact: true })).toBeVisible()
  await expect(page.locator('[data-pending] .mission-card')).toHaveCount(0)
  await expect(page.locator('#capSubmit')).toHaveText('Save')
  await expect(page.locator('#capSavePlace')).toBeHidden()

  // Real restaurant request still starts a Concierge mission on Enter.
  const request = 'Find a table for four tonight near me'
  await cap.fill(request)
  await expect(page.locator('#capSubmit')).toHaveText('Ask')
  await expect(page.locator('#capSavePlace')).toBeVisible()
  await cap.press('Enter')
  await expect(page.locator('[data-pending] .mission-card')).toHaveCount(1)
  await expect(page.locator('[data-pending] .mission-prompt')).toHaveText(request)
  await expect(page.getByRole('heading', { name: request, exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(errors).toEqual([])
})
