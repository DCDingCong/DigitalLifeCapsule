#!/usr/bin/env node

import process from 'node:process'
import { fileURLToPath } from 'node:url'

import { createLifeHubServer } from '../server.js'

function isMainModule() {
  const entryFile = process.argv[1]
  if (!entryFile)
    return false

  return fileURLToPath(import.meta.url) === entryFile
}

async function main() {
  const role = process.argv[2] ?? 'api'

  if (role !== 'api') {
    throw new Error(`Unsupported life-hub role: ${role}`)
  }

  const host = process.env.LIFE_HUB_HOST ?? '0.0.0.0'
  const port = Number(process.env.LIFE_HUB_PORT ?? process.env.PORT ?? '8787')
  const databaseFilePath = process.env.LIFE_HUB_DATABASE_FILE
    ?? process.env.LIFE_HUB_DATA_FILE
    ?? './.data/life-hub/life-hub.sqlite'
  const secretKey = process.env.LIFE_HUB_SECRET_KEY ?? 'life-hub-dev-secret'
  const defaultAdminUsername = process.env.LIFE_HUB_ADMIN_USERNAME ?? 'admin'
  const defaultAdminPassword = process.env.LIFE_HUB_ADMIN_PASSWORD ?? 'ChangeMe123!'

  const server = createLifeHubServer({
    databaseFilePath,
    defaultAdminPassword,
    defaultAdminUsername,
    host,
    port,
    secretKey,
  })

  const { baseUrl } = await server.listen()
  process.stdout.write(`[life-hub] api listening at ${baseUrl}\n`)
}

if (isMainModule()) {
  void main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown error'
    process.stderr.write(`${message}\n`)
    process.exit(1)
  })
}
