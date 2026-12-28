import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { saveStore, validKey } from './keychain.js'
import { setupPage } from './setup-page.js'

const help =
  'Set SANDBASE_API_KEY in your local environment, then retry. Never paste a key in chat.'
function openBrowser(url: string) {
  if (
    process.env.SSH_CONNECTION ||
    process.env.CI ||
    (process.platform === 'linux' &&
      !process.env.DISPLAY &&
      !process.env.WAYLAND_DISPLAY)
  )
    throw Error(help)
  const [bin, ...args] =
    process.platform === 'darwin'
      ? ['/usr/bin/open', url]
      : process.platform === 'win32'
        ? [
            join(
              process.env.SystemRoot || 'C:\\Windows',
              'System32',
              'rundll32.exe',
            ),
            'url.dll,FileProtocolHandler',
            url,
          ]
        : ['/usr/bin/xdg-open', url]
  return new Promise<void>((resolve, reject) => {
    const child = spawn(bin, args, { stdio: 'ignore', windowsHide: true })
    child.once('error', () => reject(Error(help)))
    child.once('exit', (code) => (code === 0 ? resolve() : reject(Error(help))))
    child.unref()
  })
}

interface Options {
  signal?: AbortSignal
  persist?: boolean
  open?: (url: string) => Promise<void>
  save?: (key: string) => void
  timeoutMs?: number
}
export function connect({
  signal,
  persist = false,
  open = openBrowser,
  save = saveStore,
  timeoutMs = 300000,
}: Options = {}) {
  return new Promise<string>((resolve, reject) => {
    signal?.throwIfAborted()
    const token = randomBytes(32).toString('hex')
    const nonce = randomBytes(16).toString('hex')
    let origin = '',
      done = false
    const server = createServer(
      { requestTimeout: 10000, headersTimeout: 10000 },
      async (req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Referrer-Policy', 'no-referrer')
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'none'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; style-src 'nonce-" +
            nonce +
            "'; script-src 'nonce-" +
            nonce +
            "'",
        )
        res.setHeader('Connection', 'close')
        const reply = (code: number, text = '') => {
          res.writeHead(code)
          res.end(text)
        }
        if (done || 'http://' + req.headers.host !== origin) return reply(403)
        if (req.method === 'GET' && req.url === '/') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          return reply(200, setupPage(nonce, persist))
        }
        if (
          req.method !== 'POST' ||
          req.url !== '/connect' ||
          req.headers.origin !== origin ||
          req.headers['x-setup-token'] !== token ||
          req.headers['content-type'] !== 'application/json'
        )
          return reply(403)
        let data
        try {
          let body = ''
          for await (const chunk of req) {
            body += chunk
            if (body.length > 2048) return reply(413)
          }
          data = JSON.parse(body)
        } catch {
          return reply(400)
        }
        if (done) return reply(410)
        if (data?.cancel === true) {
          reply(200)
          return finish(Error('Setup cancelled.'), '', true)
        }
        const key = typeof data?.key === 'string' ? data.key.trim() : ''
        if (!validKey(key))
          return reply(400, 'Check your Sandbase API key and try again.')
        if (persist || data.remember === true) {
          try {
            save(key)
          } catch {
            return reply(
              503,
              persist
                ? help
                : 'Could not save securely. Uncheck Remember to continue once, or set SANDBASE_API_KEY.',
            )
          }
        }
        reply(200)
        finish(undefined, key)
      },
    )
    const abort = () => finish(Error('Cancelled'))
    const timer = setTimeout(
      () => finish(Error('Setup expired. ' + help)),
      timeoutMs,
    )
    function finish(error?: Error, value = '', replied = false) {
      if (done) return
      done = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      server.close()
      if (error) {
        if (!replied) server.closeAllConnections()
        reject(error)
      } else resolve(value)
    }
    signal?.addEventListener('abort', abort, { once: true })
    server.on('error', () => finish(Error(help)))
    server.listen(0, '127.0.0.1', async () => {
      const address = server.address()
      if (!address || typeof address === 'string' || done)
        return finish(Error(help))
      origin = 'http://127.0.0.1:' + address.port
      try {
        await open(origin + '/#' + token)
      } catch {
        finish(Error(help))
      }
    })
  })
}
