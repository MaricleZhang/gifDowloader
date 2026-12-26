import { readFile, writeFile } from 'node:fs/promises'
import { renderToString } from 'react-dom/server'
import App from './src/App'

const file = 'dist/index.html'
const html = await readFile(file, 'utf8')
const outlet = '<div id="root"></div>'
if (!html.includes(outlet)) throw new Error('No prerender outlet')
await writeFile(file, html.replace(outlet, () => '<div id="root">' + renderToString(<App />) + '</div>'))
