import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.describe('JLPT catalog recovery', () => {
  test('không hiển thị CTA 0/0 khi catalog lỗi và khôi phục sau retry', async ({ page }) => {
    let catalogAttempts = 0
    await page.route('**/api/user/daily-dashboard', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) })
    })
    await page.route('**/api/curriculum/N5/vocab/catalog', async (route) => {
      catalogAttempts += 1
      if (catalogAttempts <= 2) {
        await route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ detail: 'upstream unavailable' }) })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ id: 'lesson-1', title: 'Bài 1', count: 8 }]),
      })
    })

    await page.goto('/learn/jlpt')
    await expect(page.getByRole('alert')).toContainText('Chưa tải được dữ liệu giáo trình.')
    await expect(page.getByRole('button', { name: 'Tiếp tục học' })).toHaveCount(0)
    await expect(page.getByText(/0\/0/)).toHaveCount(0)

    const retry = page.getByRole('button', { name: 'Thử lại' })
    await retry.click()
    await expect(page.getByRole('button', { name: 'Tiếp tục học' })).toBeVisible()
    await expect(page.getByText(/0\/0/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Bài 1' })).toBeVisible()
    expect(catalogAttempts).toBe(3)
  })

  test('route không còn lỗi axe serious trong shell và màn JLPT', async ({ page }) => {
    await page.route('**/api/user/daily-dashboard', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) })
    })
    await page.route('**/api/curriculum/N5/vocab/catalog', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) })
    })
    await page.goto('/learn/jlpt')
    await page.waitForTimeout(500)

    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations.filter((violation) => violation.impact === 'serious')).toEqual([])
  })
})
