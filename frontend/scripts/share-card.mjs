// Render the share banner from the site's local assets. Normal builds use the saved PNG.
import { chromium } from 'playwright'
import { fileURLToPath } from 'node:url'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
  await page.goto(new URL('./share-card.html', import.meta.url).href)
  await page.evaluate(async () => {
    await Promise.all(Array.from(document.images, image => image.decode()))
    await document.fonts.ready
    if (!document.fonts.check('900 160px Outfit')) throw new Error('Outfit font unavailable')
  })
  await page.screenshot({path: fileURLToPath(new URL('../public/gifdrop-card.png', import.meta.url))})
} finally {
  await browser.close()
}
