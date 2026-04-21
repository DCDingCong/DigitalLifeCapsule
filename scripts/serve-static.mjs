import { createReadStream } from 'node:fs'
import { access, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import process from 'node:process'

const [rootArg, portArg] = process.argv.slice(2)

if (!rootArg || !portArg) {
  process.stderr.write('Usage: node scripts/serve-static.mjs <rootDir> <port>\n')
  process.exit(1)
}

const rootDir = resolve(rootArg)
const port = Number(portArg)

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
}

async function fileExists(path) {
  try {
    await access(path)
    return true
  }
  catch {
    return false
  }
}

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname
  const filePath = pathname === '/'
    ? join(rootDir, 'index.html')
    : join(rootDir, pathname.slice(1))
  const fallbackPath = join(rootDir, 'index.html')

  const targetPath = await fileExists(filePath) ? filePath : fallbackPath
  const targetStat = await stat(targetPath)

  if (targetStat.isDirectory()) {
    response.statusCode = 404
    response.end('Directory listing is not supported.')
    return
  }

  const extension = extname(targetPath)
  response.statusCode = 200
  response.setHeader('content-type', MIME_TYPES[extension] ?? 'application/octet-stream')
  createReadStream(targetPath).pipe(response)
})

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`[static] serving ${rootDir} at http://127.0.0.1:${port}\n`)
})
