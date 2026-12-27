import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.use({ locale: 'zh-CN' })

test('prerendered home, example, both file formats', async ({page}, info) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  const response = await page.goto('/')
  expect(await response!.text()).toContain('How to download a GIF')
  await page.evaluate(() => document.fonts.ready)
  await expect(page.getByRole('heading', {level:1})).toContainText('X GIF 下载器')
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(await overflow()).toBe(false)
  await page.screenshot({path:info.outputPath('home.png'),fullPage:true})
  await page.getByRole('button',{name:'试试示例'}).click()
  await expect(page.locator('video')).toBeVisible()
  await expect.poll(() => page.locator('video').evaluate(v => (v as HTMLVideoElement).videoWidth)).toBe(480)
  await page.screenshot({path:info.outputPath('preview.png')})
  for (const format of ['MP4','GIF']) {
    const download = page.waitForEvent('download')
    await page.getByRole('button', {name:'下载 ' + format}).click()
    const file = await download
    const data = await readFile(await file.path())
    expect(file.suggestedFilename()).toMatch(new RegExp(format.toLowerCase() + '$'))
    if (format === 'GIF') {
      expect(data.subarray(0,6).toString()).toBe('GIF89a')
      expect(data.includes('NETSCAPE2.0')).toBe(true)
    } else expect(data.subarray(4,8).toString()).toBe('ftyp')
    expect(await overflow()).toBe(false)
  }
  await page.getByRole('button',{name:'关闭结果'}).click()
  await expect(page.locator('video')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('validation, provider errors, language, theme and help', async ({page}) => {
  await page.goto('/')
  const input = page.getByRole('textbox')
  const submit = page.getByRole('button',{name:'解析链接'})
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('先粘贴')
  await input.fill('https://x.com.evil.example/test/status/123')
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('有效')
  await input.fill('https://x.com/test/status/123')
  for (const [code, reason] of [['NO_GIF','没有 GIF'],['PROVIDER_BUSY','稍后重试'],['UNAVAILABLE','私密']]) {
    await page.route('**/api/resolve', r => r.fulfill({status:422,json:{code}}), {times:1})
    await submit.click()
    await expect(page.getByRole('alert')).toContainText(reason)
    await expect(input).toHaveValue('https://x.com/test/status/123')
  }
  await page.getByRole('button',{name:'语言'}).click()
  await page.getByText('English').click()
  await page.getByRole('button',{name:'Switch theme'}).click()
  await expect(page.getByRole('heading',{level:1})).toContainText('Downloader')
  await page.getByText('Which posts are supported?').click()
  await expect(page.getByText(/Use a public x.com/)).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await expect(page.getByRole('heading',{level:1})).toContainText('下载器')
})

if (process.env.LIVE_POST_URL) {
  const post = process.env.LIVE_POST_URL
  test('resolve and download an actual public X GIF via the local proxy', async ({page}) => {
    await page.goto('/')
    test.setTimeout(110000)
    await page.getByRole('textbox').fill(post)
    await page.getByRole('button',{name:'解析链接'}).click()
    await expect(page.locator('video').first()).toBeVisible({timeout:26000})
    await expect.poll(() => page.locator('video').first().evaluate(v => (v as HTMLVideoElement).videoWidth), {timeout:35000}).toBeGreaterThan(0)
    for (const format of ['MP4','GIF']) {
      const download = page.waitForEvent('download')
      await page.getByRole('button',{name:'下载 '+format}).first().click()
      const file = await download
      const bytes = await readFile(await file.path())
      if (format === 'GIF') expect(bytes.includes('NETSCAPE2.0')).toBe(true)
      else expect(bytes.subarray(4,8).toString()).toBe('ftyp')
      await file.delete()
    }
  })
}

test('paste, clear and recover from a conversion error', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'clipboard',{value:{readText: async () => ' https://twitter.com/demo/status/123?s=20 '}})
  })
  await page.goto('/')
  await page.getByRole('button',{name:'粘贴',exact:true}).click()
  await expect(page.getByRole('textbox')).toHaveValue('https://twitter.com/demo/status/123?s=20')
  await page.getByRole('button',{name:'清空链接'}).click()
  await expect(page.getByRole('textbox')).toHaveValue('')
  await page.getByRole('button',{name:'试试示例'}).click()
  await page.route('**/download?format=gif', r=>r.fulfill({ status:422,json:{code:'CONVERSION_FAILED'}}))
  await page.getByRole('button',{name:'下载 GIF'}).click()
  await expect(page.getByRole('alert')).toContainText('GIF 转换失败')
  await expect(page.getByRole('button',{name:'下载 MP4'})).toBeEnabled()
})
