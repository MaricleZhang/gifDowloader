import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { buildApp } from '../src/app.js'
import { ApiError } from '../src/config.js'
import { MockAgent } from 'undici'
import { fetchBytes, parsePostId, mediaUrl, parseStatus, retryTransient, type Provider } from '../src/provider.js'
import { MediaStore } from '../src/store.js'
import { convertGif } from '../src/transcode.js'

const id = '1999999999999999999'
const post = 'https://x.com/user/status/' + id
const url = 'https://video.twimg.com/tweet_video/demo.mp4?tag=1'
const mock: Provider = {
  resolve: async () => [{url, width: 480, height: 270}],
  mp4: () => readFile(new URL('../assets/example.mp4', import.meta.url)),
}

async function setup(t: TestContext, options: Parameters<typeof buildApp>[0] = {}) {
  const app = await buildApp({ provider: mock, ...options })
  t.after(() => app.close())
  const resolve = (url = post) => app.inject({method:'POST',url:'/api/resolve',payload:{url}})
  return {app, resolve}
}

test('status URLs: preserve 64-bit IDs, strip query/fragments and screen out other origins', () => {
  for (const link of [post, post + '?s=20#one', post + '/photo/1', 'https://mobile.twitter.com/i/web/status/' + id,
    'https://www.x.com/i/status/' + id + '/video/2']) assert.equal(parsePostId(link), id)
  for (const link of [null, '', 'ftp://x.com/test/status/42', 'https://twitter.com.fake.test/i/status/2',
    'https://x.com@127.0.0.1/u/status/2','https://x.com:9000/u/status/12','https://x.com/u/status/a1',
    post+'/replies', 'https://x.com/user/status/0']) assert.throws(() => parsePostId(link), {code:'INVALID_URL'})
})

test('media allowlist validates the parsed host, scheme and path', () => {
  assert.equal(mediaUrl(url), url)
  for (const value of ['http://video.twimg.com/tweet_video/a.mp4',url.replace('.com/','.com.invalid/'),
    'https://video.twimg.com/../etc/file.mp4',url.replace('demo.mp4','demo.m3u8'),url.replace('.com/', '.com:8888/')]) {
    assert.equal(mediaUrl(value), undefined)
  }
})

test('FxEmbed v2 handles mixed media, providers and blocked posts', () => {
  const gif = {type:'gif', url, width:200, height:100}
  const result = (videos: unknown[]) => parseStatus({code:200,status:{id,media:{videos}}}, id)
  assert.deepEqual(result([{type:'video',url},gif,gif]), [{url,width:200,height:100}])
  assert.deepEqual(result([{...gif,url:null,formats:[{url}]}]), [{url,width:200,height:100}])
  assert.throws(() => result([{type:'video',url}]), {code:'NO_GIF'})
  assert.throws(() => result([{...gif,url:'http://127.0.0.1'}]), {code:'UPSTREAM'})
  assert.throws(() => parseStatus({code:200,status:{id,author:{protected:true}}},id), {code:'UNAVAILABLE'})
  assert.throws(() => parseStatus({code:429},id), {code:'PROVIDER_BUSY'})
  assert.throws(() => parseStatus({code:404},id), {code:'UNAVAILABLE'})
  assert.throws(() => parseStatus({code:200,status:{id:'wrong'}},id), {code:'UPSTREAM'})
})

test('cache honors the byte budget, media identifiers expire', () => {
  const store = new MediaStore(100, 10)
  const [a,b] = store.register(id, [{url},{url}], 100)
  store.cache(a!.id,Buffer.alloc(7))
  store.cache(b!.id,Buffer.alloc(7))
  assert.equal(store.get(a!.id,120).data, undefined)
  assert.equal(store.get(b!.id,120).data?.length,7)
  assert.throws(() => store.get(b!.id,200), {code:'EXPIRED'})
})

test('resolve returns opaque references, previews support Range, MP4 never calls FFmpeg', async t => {
  let reads = 0
  const {app,resolve} = await setup(t, {provider:{...mock,mp4:async () => {
    reads++
    return Buffer.from('example-mp4')
  }},convert:async () => {throw new Error('unexpected conversion')}})
  assert.equal((await resolve('https://malicious.test')).statusCode,400)
  const res = await resolve()
  assert.equal(res.statusCode,200)
  assert.equal(res.body.includes('twimg'),false)
  const target = '/api/media/'+res.json().media[0].id
  const range = (range:string) => app.inject({url:target+'/preview',headers:{range}})
  const part = await range('bytes=0-1')
  assert.equal(part.statusCode,206)
  assert.equal(part.body,'ex')
  assert.equal(part.headers['content-range'],'bytes 0-1/11')
  assert.equal((await range('bytes=-3')).body,'mp4')
  assert.equal((await range('bytes=3-')).body,'mple-mp4')
  assert.equal((await range('bytes=11-')).statusCode,416)
  const mp4 = await app.inject(target+'/download?format=mp4')
  assert.equal(mp4.body,'example-mp4')
  assert.match(String(mp4.headers['content-disposition']), /attachment;.*\.mp4/)
  assert.equal(reads,1)
  assert.equal((await app.inject(target+'/download?format=png')).statusCode,400)
  assert.equal((await app.inject('/api/media/fake/preview')).statusCode,410)
})

test('the rate limiter uses the client address and sends a usable error', async t => {
  const {resolve} = await setup(t, {limits:{resolveLimit:1}})
  assert.equal((await resolve()).statusCode,200)
  const limited = await resolve()
  assert.equal(limited.statusCode,429)
  assert.equal(limited.json().code,'RATE_LIMIT')
})

test('a full GIF slot still allows MP4, and a failed conversion frees the slot', async t => {
  let release!: () => void
  let entered!: () => void
  const gate = new Promise<void>(resolve => {release = resolve})
  const started = new Promise<void>(resolve => {entered = resolve})
  const {app,resolve} = await setup(t,{limits:{conversions:1},convert:async () => {
    entered()
    await gate
    throw new ApiError(422,'CONVERSION_FAILED')
  }})
  const path = '/api/media/'+(await resolve()).json().media[0].id+'/download?format='
  const first = app.inject(path+'gif').then(r=>r)
  await started
  try {
    assert.equal((await app.inject(path+'gif')).statusCode,503)
    assert.equal((await app.inject(path+'mp4')).statusCode,200)
  } finally {release()}
  assert.equal((await first).statusCode,422)
  assert.equal((await app.inject(path+'gif')).statusCode,422)
})

test('real FFmpeg creates a looping, multi-frame GIF and removes temp files after failure or abort', async () => {
  const files = async () => (await readdir(tmpdir())).filter(name=>name.startsWith('gifdrop-')).sort()
  const before = await files()
  const signal = new AbortController().signal
  const source = await mock.mp4(url, signal)
  const bytes = await convertGif(source, signal)
  assert.equal(bytes.toString('ascii',0,6),'GIF89a')
  assert.ok(bytes.includes('NETSCAPE2.0'))
  const probe = spawnSync('ffprobe',['-v','error','-count_frames','-show_entries','stream=nb_read_frames','-of','csv=p=0','pipe:0'],{input:bytes})
  assert.ok(Number(probe.stdout.toString().trim()) > 1)
  await assert.rejects(convertGif(Buffer.from('broken'),signal),{code:'CONVERSION_FAILED'})
  await assert.rejects(convertGif(source,AbortSignal.abort()))
  assert.deepEqual(await files(),before)
})

test('parallel requests share upstream work but own independent media references', async t => {
  let calls = 0
  const {resolve} = await setup(t, {provider:{...mock,resolve:async () => {
    calls++
    await new Promise(resolve => setTimeout(resolve,30))
    return [{url}]
  }}})
  const [a,b] = await Promise.all([resolve(),resolve(post+'?s=20')])
  assert.equal(a.statusCode,200)
  assert.equal(b.statusCode,200)
  assert.equal(calls,1)
  assert.notEqual(a.json().media[0].id, b.json().media[0].id)
  await resolve()
  assert.equal(calls,2)
})

test('retry once for a timeout but not for a rate limit or unavailable post', async () => {
  const signal = new AbortController().signal
  let attempts = 0
  await assert.rejects(retryTransient(async () => {
    attempts++
    throw new ApiError(504,'TIMEOUT')
  },signal),{code:'TIMEOUT'})
  assert.equal(attempts,2)
  for (const code of ['UNAVAILABLE','PROVIDER_BUSY']) {
    attempts = 0
    await assert.rejects(retryTransient(async () => {
      attempts++
      throw new ApiError(503,code)
    },signal),{code})
    assert.equal(attempts,1)
  }
})

test('unread upstream errors and oversized responses leave the API usable', async t => {
  const agent = new MockAgent()
  agent.disableNetConnect()
  t.after(() => agent.close())
  const origin = 'https://api.fxtwitter.com'
  const pool = agent.get(origin)
  const request = () => fetchBytes(origin+'/test', 16, new AbortController().signal, false, agent)
  pool.intercept({path:'/test'}).reply(404, 'missing post')
  pool.intercept({path:'/test'}).reply(429, 'busy')
  pool.intercept({path:'/test'}).reply(200, 'a'.repeat(70000), {headers:{'content-length':'70000'}})
  pool.intercept({path:'/test'}).reply(200, 'a'.repeat(20))
  pool.intercept({path:'/test'}).reply(200, 'success')
  await assert.rejects(request(), {code:'UNAVAILABLE'})
  await assert.rejects(request(), {code:'PROVIDER_BUSY'})
  await assert.rejects(request(), {code:'TOO_LARGE'})
  await assert.rejects(request(), {code:'TOO_LARGE'})
  assert.equal((await request()).toString(), 'success')
})
