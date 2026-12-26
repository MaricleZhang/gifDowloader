import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ApiError, maxGif, maxSeconds } from './config.js'

function run(command: string, args: string[], signal: AbortSignal) {
  return new Promise<string>((resolve, reject) => {
    signal.throwIfAborted()
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'ignore'] })
    const stop = () => { child.kill('SIGKILL') }
    signal.addEventListener('abort', stop, { once: true })
    let stdout = ''
    child.stdout.on('data', data => { stdout += data.toString() })
    child.once('error', () => reject(new ApiError(500, 'CONVERTER_MISSING')))
    child.once('close', code => {
      signal.removeEventListener('abort', stop)
      if (signal.aborted) reject(new ApiError(504, 'TIMEOUT'))
      else if (code !== 0) reject(new ApiError(422, 'CONVERSION_FAILED'))
      else resolve(stdout)
    })
  })
}

export async function convertGif(mp4: Buffer, client: AbortSignal) {
  const signal = AbortSignal.any([client, AbortSignal.timeout(45000)])
  const directory = await mkdtemp(join(tmpdir(), 'gifdrop-'))
  const input = join(directory, 'source.mp4')
  const output = join(directory, 'result.gif')
  const options = ['-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov']
  try {
    await writeFile(input, mp4, { signal })
    const probe = await run('ffprobe', [...options,
      '-select_streams', 'v:0', '-show_entries', 'stream=width,height,codec_name:format=duration',
      '-of', 'json', input], signal)
    const { streams, format } = JSON.parse(probe)
    const stream = streams?.[0]
    if (!stream || stream.codec_name !== 'h264' || !(Number(format?.duration) > 0)) {
      throw new ApiError(422, 'CONVERSION_FAILED')
    }
    if (Number(format.duration) > maxSeconds || stream.width * stream.height > 4096 * 2160) {
      throw new ApiError(413, 'TOO_LARGE')
    }
    // Per-frame palettes keep memory bounded even for longer loops.
    const filter = "[0:v:0]fps=15,scale='min(720,iw)':'min(720,ih)':force_original_aspect_ratio=decrease:flags=lanczos,split[a][b];" +
      '[a]palettegen=stats_mode=single:reserve_transparent=0[p];[b][p]paletteuse=new=1:dither=bayer:bayer_scale=3[out]'
    await run('ffmpeg', ['-nostdin', ...options, '-threads', '2', '-i', input,
      '-filter_complex_threads', '1', '-filter_complex', filter, '-map', '[out]', '-an',
      '-t', String(maxSeconds), '-fs', String(maxGif), '-loop', '0', output], signal)
    if ((await stat(output)).size >= maxGif) throw new ApiError(413, 'TOO_LARGE')
    const gif = await readFile(output, { signal })
    if (gif.toString('ascii', 0, 6) !== 'GIF89a' || gif.at(-1) !== 0x3b) {
      throw new ApiError(422, 'CONVERSION_FAILED')
    }
    return gif
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
