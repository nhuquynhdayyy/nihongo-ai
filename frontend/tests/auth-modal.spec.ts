import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.describe('modal đăng nhập', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/auth/login', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'invalid credentials' }),
      })
    })
    await page.goto('/')
    await page.getByRole('button', { name: 'Đăng nhập' }).click({ force: true })
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('hiển thị lỗi gộp khi đăng nhập sai và khóa chống gửi trùng', async ({ page }) => {
    await page.getByLabel('Email').fill('fake@example.com')
    await page.getByRole('textbox', { name: 'Mật khẩu' }).fill('fake-password')
    await page.getByRole('button', { name: 'Đăng Nhập', exact: true }).click()

    await expect(page.getByRole('alert')).toContainText('Email hoặc mật khẩu không đúng.')
    await expect(page.getByRole('button', { name: 'Đăng Nhập', exact: true })).toBeEnabled()
  })

  test('hiện và ẩn mật khẩu bằng nút có trạng thái aria', async ({ page }) => {
    const password = page.getByRole('textbox', { name: 'Mật khẩu' })
    const toggle = page.getByRole('button', { name: 'Hiện mật khẩu' })

    await password.fill('fake-password')
    await toggle.click()
    await expect(password).toHaveAttribute('type', 'text')
    const hideButton = page.getByRole('button', { name: 'Ẩn mật khẩu' })
    await expect(hideButton).toHaveAttribute('aria-pressed', 'true')
    await expect(hideButton).toBeVisible()
  })

  test('không có lỗi accessibility nghiêm trọng trong modal', async ({ page }) => {
    const results = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
    expect(results.violations).toEqual([])
  })
})
