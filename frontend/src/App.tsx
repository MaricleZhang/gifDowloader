import { useLayoutEffect, useState, useRef } from 'react'
import { Check, ChevronDown, Globe, Menu, Moon, Plus, Sun, X } from 'lucide-react'
import { browserLanguage, copy, languages, type Language } from './copy'
import { Scenery, Spark } from './Scenery'
import { Downloader } from './Downloader'

const art = ['copy', 'parse', 'save']

export default function App() {
  // The first render matches the English prerender before we read browser preferences.
  const [lang, setLang] = useState<Language>('en')
  const [dark, setDark] = useState(false)
  const [menu, setMenu] = useState<'language' | 'nav'>()
  const nav = useRef<HTMLElement>(null)
  const t = copy[lang]
  const [beforeGif, afterGif] = t.heading.split('GIF')
  useLayoutEffect(() => {
    const updateLanguage = () => setLang(browserLanguage())
    updateLanguage()
    window.addEventListener('languagechange', updateLanguage)
    try {
      if (localStorage.getItem('gifdrop:dark') === '1') setDark(true)
    } catch { /* Preferences remain in memory when storage is unavailable. */ }
    const outside = (e: Event) => { if (!nav.current?.contains(e.target as Node)) setMenu(undefined) }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(undefined) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('languagechange', updateLanguage)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  useLayoutEffect(() => {
    document.documentElement.lang = t.locale
    document.title = t.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.description)
  }, [t])
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  function toggleTheme() {
    setDark(!dark)
    try { localStorage.setItem('gifdrop:dark', dark ? '0' : '1') } catch { /* optional */ }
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
              <Globe size={17}/><span>{t.name}</span><ChevronDown size={14}/></button>
            {menu === 'language' && <div className="dropdown">{languages.map(option =>
              <button key={option} lang={copy[option].locale}
                aria-pressed={option === lang} onClick={() => {setLang(option); setMenu(undefined)}}>
                {copy[option].name}
                {option === lang && <Check size={16} aria-hidden="true"/>}
              </button>)}</div>}
          </div>
          <button className="icon-button theme" aria-label={t.theme} aria-pressed={dark} onClick={toggleTheme}>{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
          <button className="icon-button hamburger" aria-label={t.menu} aria-expanded={menu === 'nav'} onClick={() => setMenu(menu === 'nav' ? undefined : 'nav')}>{menu === 'nav' ? <X/> : <Menu/>}</button>
        </nav>
      </div>
    </header>
    <main>
      <section className="hero">
        <Scenery/>
        <div className="main-tool">
          <h1>{beforeGif}<span>GIF</span>{afterGif}</h1>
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
