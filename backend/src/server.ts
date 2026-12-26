import { buildApp } from './app.js'
import { config } from './config.js'

const server = await buildApp()
const address = await server.listen({ host: config.host, port: config.port })
console.log(`GifDrop API: ${address}`)
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await server.close()
    process.exit(0)
  })
}
