import { useEffect, useState, useRef } from 'react'
import { Check, ChevronDown, Globe, Menu, Moon, Plus, Sun, X } from 'lucide-react'
import { copy, type Language } from './copy'
import { Scenery, Spark } from './Scenery'
import { Downloader } from './Downloader'

const art = ['copy', 'parse', 'save']

export default function App() {
  const [lang, setLang] = useState<Language>('zh')
  const [dark, setDark] = useState(false)
  const [menu, setMenu] = useState<'language' | 'nav'>()
  const nav = useRef<HTMLElement>(null)
  const t = copy[lang]
  useEffect(() => {
    try {
      if (localStorage.getItem('gifdrop:lang') === 'en') setLang('en')
      if (localStorage.getItem('gifdrop:dark') === '1') setDark(true)
    } catch { /* Preferences remain in memory when storage is unavailable. */ }
    const outside = (e: Event) => { if (!nav.current?.contains(e.target as Node)) setMenu(undefined) }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(undefined) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.title = lang === 'zh' ? 'X GIF 下载器 · 免费保存 Twitter 动图和 MP4 | GifDrop' : 'X GIF Downloader · Save Twitter GIFs and MP4s | GifDrop'
  }, [lang, dark])
  function save(key: string, value: string) {
    try { localStorage.setItem('gifdrop:' + key, value) } catch { /* optional */ }
    setMenu(undefined)
  }
  return <>
    <header>
      <div className="bar">
        <a className="brand" href="#top" aria-label="GifDrop"><img src="/mark.svg" width="36" height="36" alt=""/>GifDrop</a>
        <nav ref={nav}>
          <div className={'links' + (menu === 'nav' ? ' visible' : '')}>
            <a href="#guide" onClick={() => setMenu(undefined)}>{t.guide}</a>
            <a href="#faq" onClick={() => setMenu(undefined)}>{t.faq}</a>
          </div>
          <div className="language">
            <button aria-label={t.language} className="lang" aria-expanded={menu === 'language'} onClick={() => setMenu(menu === 'language' ? undefined : 'language')}>
              <Globe size={17}/><span>{lang === 'zh' ? '简体中文' : 'English'}</span><ChevronDown size={14}/></button>
            {menu === 'language' && <div className="dropdown">{(['zh','en'] as const).map(l =>
              <button key={l} onClick={() => {setLang(l); save('lang', l)}}>{l === 'zh' ? '简体中文' : 'English'}{l === lang && <Check size={16}/>}</button>)}</div>}
          </div>
          <button className="icon-button theme" aria-label={t.theme} aria-pressed={dark} onClick={() => {setDark(!dark); save('dark', dark ? '0':'1')}}>{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
          <button className="icon-button hamburger" aria-label={t.menu} aria-expanded={menu === 'nav'} onClick={() => setMenu(menu === 'nav' ? undefined : 'nav')}>{menu === 'nav' ? <X/> : <Menu/>}</button>
        </nav>
      </div>
    </header>
    <main>
      <section className="hero">
        <Scenery/>
        <div className="main-tool">
          <h1>X <span>GIF</span> {t.heading}</h1>
          <p className="intro">{t.intro}</p>
          <Downloader lang={lang}/>
        </div>
      </section>
      <section className="guide" id="guide">
        <h2><Spark/>{t.stepsTitle}<Spark/></h2>
        <ol className="steps">{t.steps.map(([title,body], i) => <li key={i}>
          <div className="step-art"><img alt="" src={'/art/' + art[i] + '.svg'}/><span aria-hidden="true">0{i+1}</span></div>
          <div><h3>{title}</h3><p>{body}</p></div>
        </li>)}</ol>
      </section>
      <section id="faq" className="faq">
        <h2><Spark/>{t.faq}<Spark/></h2>
        {t.questions.map(([q,a],i) => <details key={i} id={i === 4 ? 'privacy' : undefined}>
          <summary>{q}<Plus size={20}/></summary><p>{a}</p>
        </details>)}
      </section>
    </main>
    <footer><div><strong>© GifDrop</strong><span>{t.note}</span>
      <a href="#privacy" onClick={() => document.getElementById('privacy')?.setAttribute('open','')}>{t.privacy}</a>
    </div></footer>
  </>
}
