import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronRight, CircleAlert, Clipboard, Download, ExternalLink, Link2, LoaderCircle, Play, X } from 'lucide-react'
import { copy, message, type Language } from './copy'

type Media = { id: string; width?: number; height?: number }
type Result = { postId: string; media: Media[] }
type Format = 'mp4' | 'gif'

async function api(path: string, signal: AbortSignal, init?: RequestInit) {
  const res = await fetch('/api/' + path, { ...init, signal })
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.code || 'NETWORK')
  }
  return res
}

function Animation({ media, postId, index, lang, retry }: {
  media: Media; postId: string; index: number; lang: Language; retry: () => void
}) {
  const t = copy[lang]
  const [format, setFormat] = useState<Format>()
  const [error, setError] = useState('')
  const [file, setFile] = useState<{href: string; name: string}>()
  const [broken, setBroken] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => () => { if (file) URL.revokeObjectURL(file.href) }, [file])
  const download = async (type: Format) => {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setFormat(type)
    setError('')
    setFile(undefined)
    try {
      const response = await api(`media/${media.id}/download?format=${type}`, controller.signal)
      if (!response.headers.get('content-type')?.startsWith(type === 'gif' ? 'image/gif' : 'video/mp4')) throw new Error('NETWORK')
      const blob = await response.blob()
      if (controller.signal.aborted) return
      const href = URL.createObjectURL(blob)
      const name = `GifDrop-${postId}-${index + 1}.${type}`
      setFile({ href, name })
      const anchor = document.createElement('a')
      anchor.download = name
      anchor.href = href
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message)
    } finally {
      active.current = null
      setFormat(undefined)
    }
  }
  return <article className="animation">
    {broken ? <div className="broken">{t.previewFail}</div> :
      <video src={`/api/media/${media.id}/preview`} muted autoPlay loop playsInline controls
        aria-label={t.result} onError={() => setBroken(true)}/>}
    <div className="media-info">
      <div className="media-title"><strong>{postId === 'example' ? t.demo : t.result}</strong>
        {media.width && media.height ? <span>{media.width} × {media.height}</span> : null}</div>
      <div className="downloads">{(['gif', 'mp4'] as const).map(type =>
        <button className={type === 'gif' ? 'primary' : 'secondary'} key={type} onClick={() => download(type)} disabled={!!format}>
          {format === type ? <><LoaderCircle size={17} className="spin"/>{type === 'gif' ? t.converting : t.downloading}</> :
            <><Download size={17}/>{t.save} {type.toUpperCase()}</>}
        </button>)}</div>
      {format && <button className="inline" onClick={() => active.current?.abort()}>{t.cancel}</button>}
      {error && <p role="alert">{message(error, lang)} {error === 'EXPIRED' && <button className="inline" onClick={retry}>{t.retry}</button>}</p>}
      {file && <p role="status">{t.ready} <a className="inline" href={file.href} download={file.name}>{t.saveAgain}</a></p>}
      {postId !== 'example' && <a className="source" href={`https://x.com/i/status/${postId}`} target="_blank" rel="noreferrer">{t.original} <ExternalLink size={13}/></a>}
    </div>
  </article>
}

export function Downloader({ lang }: { lang: Language }) {
  const t = copy[lang]
  const input = useRef<HTMLInputElement>(null)
  const active = useRef<AbortController | null>(null)
  const [url, setUrl] = useState('')
  const [result, setResult] = useState<Result>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => () => active.current?.abort(), [])
  function reset(value: string) {
    active.current?.abort()
    setUrl(value)
    setError('')
    setResult(undefined)
    setBusy(false)
  }
  async function paste() {
    try {
      const value = await navigator.clipboard.readText()
      reset(value.trim())
      if (!value.trim()) setError('EMPTY')
    } catch { setError('PASTE') }
    input.current?.focus()
  }
  async function resolve(demo = false) {
    if (!demo && !url.trim()) {
      setError('EMPTY')
      input.current?.focus()
      return
    }
    reset(demo ? '' : url.trim())
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      const response = await api(demo ? 'example' : 'resolve', controller.signal, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(demo ? {} : { url: url.trim() }),
      })
      const data: Result = await response.json()
      if (!data.media?.length) throw new Error('NO_GIF')
      if (!controller.signal.aborted) setResult(data)
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message)
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }
  return <div className="downloader">
    <form className={'form' + (error ? ' invalid' : '')} onSubmit={e => {e.preventDefault(); void resolve()}}>
      <div className="field">
        <Link2 className="link-icon" size={24} strokeWidth={2.2} aria-hidden="true"/>
        <input ref={input} aria-label={t.placeholder} autoComplete="off" spellCheck={false} inputMode="url" maxLength={2048}
          value={url} placeholder={t.placeholder} onChange={e => reset(e.target.value)}/>
        {url ? <button type="button" className="icon-button" aria-label={t.clear} onClick={() => {reset(''); input.current?.focus()}}><X size={20}/></button> :
          <button type="button" className="paste" onClick={paste} aria-label={t.paste}><Clipboard size={17}/><span>{t.paste}</span></button>}
      </div>
      <button type="submit" disabled={busy} className="primary submit">
        {busy ? <>{t.loading}<LoaderCircle className="spin" size={20}/></> : <>{t.submit}<ArrowRight size={21} strokeWidth={2.4}/></>}
      </button>
    </form>
    {error && <div className="error" role="alert"><CircleAlert size={17}/>{message(error, lang)}</div>}
    {!result && <div className="sample"><span>{t.exampleLead}</span>
      <button disabled={busy} onClick={() => resolve(true)}><span className="play"><Play size={10} fill="currentColor" /></span>{t.example}<ChevronRight size={15}/></button>
    </div>}
    {result && <div className="results" aria-live="polite">
      <button className="icon-button close" aria-label={t.close} onClick={() => reset(url)}><X size={19}/></button>
      {result.media.map((m,i) => <Animation key={m.id} media={m} postId={result.postId} index={i} lang={lang}
        retry={() => resolve(result.postId === 'example')} />)}
    </div>}
  </div>
}
