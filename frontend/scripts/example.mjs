// Optional regeneration of the bundled silent pixel-art animation. Run from frontend/.
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

const art = await Promise.all(['cat', 'heart'].map(async name =>
  'data:image/svg+xml;base64,' + (await readFile('public/art/' + name + '.svg')).toString('base64')))
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.evaluate(async urls => {
    window.sprites = await Promise.all(urls.map(async url => {
      const sprite = new Image()
      sprite.src = url
      await sprite.decode()
      return sprite
    }))
  }, art)
  const encoder = spawn('ffmpeg', ['-v','error','-y','-f','image2pipe','-framerate','15','-i','pipe:0',
    '-c:v','libx264','-pix_fmt','yuv420p','-crf','15','-movflags','+faststart','../backend/assets/example.mp4'],
    {stdio:['pipe','inherit','inherit']})
  const done = once(encoder, 'close')
  for (let frame = 0; frame < 60; frame++) {
    const png = await page.evaluate(n => {
      const canvas = document.createElement('canvas')
      canvas.width = 480
      canvas.height = 270
      const ctx = canvas.getContext('2d')
      const fill = (color,x,y,w,h) => {ctx.fillStyle = color; ctx.fillRect(x,y,w,h)}
      fill('#ebe5ff',0,0,480,270)
      for (let j=0;j<24;j++) {
        const x = (j*137+n*4)%240*2
        const y = 10+(j*17%61)*4
        fill(j%2?'#ffc953':'#b199f9', x, y, 6, 6)
        if (j%3===0) {fill('#fff',x-6,y,18,6); fill('#fff',x,y-6,6,18)}
      }
      ctx.imageSmoothingEnabled = false
      const angle = n*Math.PI/15
      const dy = Math.round(Math.cos(angle)*5)*4
      ctx.drawImage(window.sprites[0],130,48+dy,220,168)
      ctx.drawImage(window.sprites[1],335,40-dy,51,45)
      return canvas.toDataURL().split(',')[1]
    }, frame)
    if (!encoder.stdin.write(Buffer.from(png,'base64'))) await once(encoder.stdin,'drain')
  }
  encoder.stdin.end()
  if ((await done)[0]) throw new Error('ffmpeg failed')
} finally {
  await browser.close()
}
