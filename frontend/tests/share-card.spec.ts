import { test, expect } from '@playwright/test'

test.use({ javaScriptEnabled: false, userAgent: 'Twitterbot/1.0' })

test('serves a matching X and Open Graph card without JavaScript', async ({page}) => {
  const home = 'https://gifdownloader.online/'
  const response = await page.goto('/')
  expect(response?.status()).toBe(200)
  await expect(page.locator('head link[rel=canonical]')).toHaveAttribute('href', home)
  const og = (key: string) => page.locator(`head meta[property="og:${key}"]`)
  const twitter = (key: string) => page.locator(`head meta[name="twitter:${key}"]`)
  await expect(og('url')).toHaveAttribute('content', home)
  await expect(og('type')).toHaveAttribute('content', 'website')
  await expect(twitter('card')).toHaveAttribute('content', 'summary_large_image')
  for (const field of ['title', 'description', 'image', 'image:alt']) {
    const value = await og(field).getAttribute('content')
    expect(value?.trim()).toBeTruthy()
    await expect(twitter(field)).toHaveAttribute('content', value!)
  }
  await expect(og('image:type')).toHaveAttribute('content', 'image/png')
  await expect(og('image:width')).toHaveAttribute('content', '1200')
  await expect(og('image:height')).toHaveAttribute('content', '630')
  const image = new URL((await og('image').getAttribute('content'))!)
  expect(image.origin).toBe(new URL(home).origin)
  // Exercise the same path on the server under test, including local preview builds.
  const png = await page.goto(image.pathname)
  expect(png?.status()).toBe(200)
  expect(png?.headers()['content-type']).toContain('image/png')
  const bytes = await png!.body()
  expect(bytes.length).toBeLessThan(5_000_000)
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630])
})
