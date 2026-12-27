import { test, expect } from '@playwright/test'

const locales = [
  { locale:'ja-JP', lang:'ja', title:'X GIF ダウンローダー', submit:'GIF を表示', empty:'貼り付けてください', description:'公開ポスト' },
  { locale:'ko-KR', lang:'ko', title:'X GIF 다운로더', submit:'GIF 불러오기', empty:'붙여넣으세요', description:'공개 게시물' },
  { locale:'fr-FR', lang:'fr', title:'Télécharger un GIF', submit:'Voir le GIF', empty:'Collez d’abord', description:'publications publiques' },
  { locale:'pt-BR', lang:'pt', title:'Baixar GIF do X', submit:'Ver GIF', empty:'Cole primeiro', description:'publicações públicas' },
  { locale:'vi-VN', lang:'vi', title:'Tải GIF từ X', submit:'Xem GIF', empty:'Hãy dán', description:'bài đăng công khai' },
  { locale:'de-DE', lang:'en', title:'X GIF Downloader', submit:'Get GIF', empty:'Paste a post link', description:'public X' },
]

for (const {locale, lang, title, submit, empty, description} of locales) {
  test.describe(locale, () => {
    test.use({locale})
    test('localizes the page, metadata and validation', async ({page}, info) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto('/')
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page).toHaveTitle(new RegExp(title))
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', new RegExp(description))
      await expect(page.locator('h1')).toHaveText(title)
      await expect(page.locator('h1 span')).toHaveText('GIF')
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({path: info.outputPath(lang + '.png')})
      await page.getByRole('button', {name:submit}).click()
      await expect(page.getByRole('alert')).toContainText(empty)
      await page.locator('.lang').click()
      await expect(page.locator('.dropdown button')).toHaveText(['English','简体中文','日本語','한국어','Français','Português','Tiếng Việt'])
      await expect(page.locator('.dropdown button[aria-pressed=true]')).toHaveAttribute('lang', lang)
      for (const width of [320, 390, 561, 761, 768, 1024, 1280]) {
        await page.setViewportSize({width, height:825})
        const layout = await page.evaluate(() => {
          const heading = document.querySelector('h1')!
          return {
            fits:document.documentElement.scrollWidth <= innerWidth,
            menuVisible:document.querySelector('.dropdown')!.getBoundingClientRect().left >= 0,
            oneLine:heading.clientHeight < parseFloat(getComputedStyle(heading).lineHeight) * 1.1,
          }
        })
        expect(layout, locale + ' at ' + width).toEqual({fits:true, menuVisible:true, oneLine:true})
      }
      expect(errors).toEqual([])
    })
  })
}

test('uses the browser language on every load and ignores old saved choices', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('gifdrop:lang', 'zh')
    Object.defineProperty(navigator, 'language', {configurable:true, value:'ja-JP'})
    Object.defineProperty(navigator, 'languages', {value:['ja-JP', 'ko-KR']})
  })
  await page.goto('/')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('lang', 'ja')
  await page.getByRole('button', {name:'言語'}).click()
  await page.getByRole('button', {name:'한국어'}).click()
  await expect(html).toHaveAttribute('lang', 'ko')
  await page.reload()
  await expect(html).toHaveAttribute('lang', 'ja')
  for (const [locale, expected] of [['zh-Hans-CN','zh-CN'], ['fr-CA','fr'], ['pt-PT','pt'], ['vi','vi'], ['de-DE','en'], ['ko-KR','ko'], ['','en']]) {
    await page.evaluate(value => {
      Object.defineProperty(navigator, 'language', {configurable:true, value})
      window.dispatchEvent(new Event('languagechange'))
    }, locale)
    await expect(html).toHaveAttribute('lang', expected)
  }
})

test('falls back to English when the browser language cannot be read', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'language', {get() {throw new Error('Language unavailable')}})
    Object.defineProperty(navigator, 'languages', {value:['ko-KR']})
  })
  await page.goto('/')
  await page.getByRole('button', {name:'Get GIF'}).click()
  await expect(page.getByRole('alert')).toHaveText('Paste a post link first.')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('works without storage and updates an open preview in place', async ({page}, info) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {get() {throw new Error('Storage disabled')}})
    Object.defineProperty(navigator, 'languages', {value:[]})
    Object.defineProperty(navigator, 'language', {value:'ja-JP'})
  })
  await page.goto('/')
  await page.getByRole('button', {name:'サンプルで試す'}).click()
  await expect(page.getByRole('button', {name:'GIF を保存'})).toBeVisible()
  await page.getByRole('button', {name:'言語'}).click()
  await page.getByRole('button', {name:'한국어'}).click()
  await expect(page.getByRole('button', {name:'GIF 저장'})).toBeVisible()
  await expect(page.locator('video')).toHaveAttribute('aria-label', '미리 보기')
  await page.route('**/download?format=gif', route => route.fulfill({status:422, json:{code:'CONVERSION_FAILED'}}))
  await page.getByRole('button', {name:'GIF 저장'}).click()
  await expect(page.getByRole('alert')).toContainText('GIF 변환에 실패')
  await page.setViewportSize({width:320, height:860})
  for (const [name, save, error] of [
    ['Français','Télécharger le GIF','La conversion en GIF a échoué'],
    ['Português','Baixar GIF','Não foi possível converter'],
    ['Tiếng Việt','Tải GIF','Không thể chuyển sang GIF'],
  ]) {
    await page.locator('.lang').click()
    await page.getByRole('button', {name, exact:true}).click()
    await expect(page.getByRole('button', {name:save})).toBeVisible()
    await expect(page.getByRole('alert')).toContainText(error)
    await expect(page.locator('.downloads button')).toHaveCount(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.screenshot({path:info.outputPath(name + '-preview.png')})
  }
})
