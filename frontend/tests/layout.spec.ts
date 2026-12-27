import { test, expect } from '@playwright/test'

test.use({ locale: 'zh-CN' })

test('layout at narrow, tablet and desktop breakpoints', async ({page}, info) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await page.evaluate(() => document.fonts.ready)
  for (const width of [320, 375, 430, 561, 768, 1024, 1280]) {
    await page.setViewportSize({width,height:825})
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if ([320,561,768,1024,1280].includes(width)) await page.screenshot({path:info.outputPath(width + '.png')})
  }
  await page.getByRole('button',{name:'语言'}).click()
  await page.getByText('English').click()
  await page.getByRole('button',{name:'Switch theme'}).click()
  for (const width of [320, 390, 768, 1131, 1440]) {
    await page.setViewportSize({width,height:825})
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if ([320,768,1131].includes(width)) await page.screenshot({path:info.outputPath('en'+width+'.png')})
  }
})
