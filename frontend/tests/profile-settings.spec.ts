import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const user = { id: 'user-1', email: 'mai@example.com', full_name: 'Mai Nguyễn', role: 'user', target_level: 'N3' }
const profile = {
  ...user,
  submissions: [{ id: 's1', exam_type: 'reading', total_questions: 10, correct_count: 8, score: 80, duration_seconds: 120, submitted_at: '2026-09-26T08:00:00Z' }],
}

test.describe('hồ sơ và cài đặt', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(({ profile: savedProfile }) => {
      localStorage.setItem('access_token', 'fake-test-token')
      localStorage.setItem('user_profile', JSON.stringify(savedProfile))
    }, { profile: user })
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname === '/api/auth/profile') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) })
        return
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) })
    })
  })

  test('mở menu người dùng và đi tới Cài đặt', async ({ page }) => {
    await page.goto('/profile')
    await expect(page.getByRole('heading', { name: 'Xin chào, Mai Nguyễn' })).toBeVisible()
    await page.getByRole('button', { name: /Mai Nguyễn/ }).click()
    await expect(page.getByRole('menuitem', { name: 'Cài đặt' })).toBeVisible()
    await page.getByRole('menuitem', { name: 'Cài đặt' }).click()
    await expect(page).toHaveURL(/\/settings(?:#.*)?$/)
    await expect(page.getByRole('heading', { name: 'Cài đặt' })).toBeVisible()
  })

  test('báo lỗi khi xác nhận mật khẩu không khớp và có accessibility cơ bản', async ({ page }) => {
    await page.goto('/settings')
    await page.locator('#settings-password-0').fill('old-password')
    await page.locator('#settings-password-1').fill('new-password')
    await page.locator('#settings-password-2').fill('different-password')
    await page.getByRole('button', { name: 'Cập nhật mật khẩu' }).click()
    await expect(page.getByRole('alert')).toContainText('Mật khẩu xác nhận chưa khớp.')

    const results = await new AxeBuilder({ page }).include('.settings-page').analyze()
    expect(results.violations).toEqual([])
  })

  test('hiển thị lịch sử và lọc theo kỹ năng trên mobile', async ({ page }) => {
    await page.goto('/profile')
    await expect(page.getByRole('columnheader', { name: 'Thời gian' })).toBeVisible()
    await page.getByLabel('Lọc theo kỹ năng').selectOption('reading')
    await expect(page.getByText('Đọc hiểu', { exact: true }).last()).toBeVisible()
  })
})
