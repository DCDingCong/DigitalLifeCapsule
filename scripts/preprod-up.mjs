import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'

async function fileExists(path) {
  try {
    await access(path)
    return true
  }
  catch {
    return false
  }
}

async function readLocalEnv() {
  const candidates = ['.env.preprod.local', '.env.preprod']
  const env = {}

  for (const candidate of candidates) {
    if (!await fileExists(candidate))
      continue

    const { readFile } = await import('node:fs/promises')
    const content = await readFile(candidate, 'utf8')
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#'))
        continue

      const separator = trimmed.indexOf('=')
      if (separator <= 0)
        continue

      const key = trimmed.slice(0, separator).trim()
      const value = trimmed.slice(separator + 1).trim()
      env[key] = value
    }
  }

  return env
}

async function main() {
  const envFileValues = await readLocalEnv()
  const env = {
    ...process.env,
    ...envFileValues,
  }

  const hubDist = resolve('services/life-hub/dist/bin/run.js')
  const miniappDist = resolve('apps/life-miniapp/dist/index.html')
  const studioDist = resolve('apps/life-studio/dist/index.html')

  if (!await fileExists(hubDist) || !await fileExists(miniappDist) || !await fileExists(studioDist)) {
    throw new Error('Preprod assets are missing. Run `pnpm preprod:build` first.')
  }

  const childProcesses = [
    spawn('node', ['services/life-hub/dist/bin/run.js', 'api'], {
      env: {
        ...env,
        LIFE_HUB_ADMIN_PASSWORD: env.LIFE_HUB_ADMIN_PASSWORD ?? 'ChangeMe123!',
        LIFE_HUB_ADMIN_USERNAME: env.LIFE_HUB_ADMIN_USERNAME ?? 'admin',
        LIFE_HUB_DATABASE_FILE: env.LIFE_HUB_DATABASE_FILE ?? './.data/preprod/life-hub/life-hub.sqlite',
        LIFE_HUB_HOST: env.LIFE_HUB_HOST ?? '127.0.0.1',
        LIFE_HUB_PORT: env.LIFE_HUB_PORT ?? '8787',
        LIFE_HUB_SECRET_KEY: env.LIFE_HUB_SECRET_KEY ?? 'life-hub-preprod-secret',
      },
      stdio: 'pipe',
    }),
    spawn('node', ['scripts/serve-static.mjs', 'apps/life-miniapp/dist', env.MINIAPP_PREPROD_PORT ?? '4174'], {
      env,
      stdio: 'pipe',
    }),
    spawn('node', ['scripts/serve-static.mjs', 'apps/life-studio/dist', env.STUDIO_PREPROD_PORT ?? '4175'], {
      env,
      stdio: 'pipe',
    }),
  ]

  const labels = ['life-hub', 'life-miniapp', 'life-studio']
  childProcesses.forEach((child, index) => {
    child.stdout.on('data', chunk => process.stdout.write(`[${labels[index]}] ${chunk}`))
    child.stderr.on('data', chunk => process.stderr.write(`[${labels[index]}] ${chunk}`))
  })

  const closeAll = () => {
    for (const child of childProcesses) {
      if (!child.killed)
        child.kill()
    }
  }

  process.on('SIGINT', closeAll)
  process.on('SIGTERM', closeAll)

  process.stdout.write('Preprod environment is starting.\n')
  process.stdout.write(`- life-hub: http://127.0.0.1:${env.LIFE_HUB_PORT ?? '8787'}\n`)
  process.stdout.write(`- life-miniapp: http://127.0.0.1:${env.MINIAPP_PREPROD_PORT ?? '4174'}\n`)
  process.stdout.write(`- life-studio: http://127.0.0.1:${env.STUDIO_PREPROD_PORT ?? '4175'}\n`)

  await Promise.race(childProcesses.map(child =>
    new Promise((resolveExit, rejectExit) => {
      child.once('exit', (code) => {
        if (code && code !== 0)
          rejectExit(new Error(`Preprod child process exited with code ${code}`))
        else
          resolveExit(undefined)
      })
    }),
  ))
}

void main().catch((error) => {
  const message = error instanceof Error ? error.message : 'Unknown preprod startup failure'
  process.stderr.write(`${message}\n`)
  process.exit(1)
})
