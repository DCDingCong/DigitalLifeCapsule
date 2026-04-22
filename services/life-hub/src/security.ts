import { Buffer } from 'node:buffer'
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export interface AdminAuthMaterial {
  passwordHash: string
  passwordSalt: string
}

function toBase64Url(input: Buffer | string) {
  return Buffer.from(input).toString('base64url')
}

export function createAccessToken() {
  return toBase64Url(randomBytes(32))
}

export function hashAccessToken(accessToken: string) {
  return createHash('sha256').update(accessToken).digest('hex')
}

export function createPasswordMaterial(password: string): AdminAuthMaterial {
  const passwordSalt = toBase64Url(randomBytes(16))
  const passwordHash = scryptSync(password, passwordSalt, 64).toString('hex')
  return {
    passwordHash,
    passwordSalt,
  }
}

export function verifyPassword(input: {
  password: string
  passwordHash: string
  passwordSalt: string
}) {
  const expected = Buffer.from(input.passwordHash, 'hex')
  const actual = scryptSync(input.password, input.passwordSalt, expected.length)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function normalizeSecretKey(secretKey: string) {
  return createHash('sha256').update(secretKey).digest()
}

export function encryptSecretConfig(config: Record<string, string>, secretKey: string) {
  const iv = randomBytes(12)
  const key = normalizeSecretKey(secretKey)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const plaintext = JSON.stringify(config)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  return [
    iv.toString('base64url'),
    authTag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.')
}

export function decryptSecretConfig(payload: string, secretKey: string) {
  const [ivPart, tagPart, encryptedPart] = payload.split('.')
  if (!ivPart || !tagPart || !encryptedPart)
    throw new Error('Invalid encrypted secret payload.')

  const iv = Buffer.from(ivPart, 'base64url')
  const authTag = Buffer.from(tagPart, 'base64url')
  const encrypted = Buffer.from(encryptedPart, 'base64url')
  const key = normalizeSecretKey(secretKey)
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8')

  return JSON.parse(decrypted) as Record<string, string>
}

function shouldMaskSecretField(key: string) {
  return /key|secret|token|password|credential/i.test(key)
}

export function maskSecretConfig(config: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(config).map(([key, value]) => {
      if (!shouldMaskSecretField(key))
        return [key, value]

      if (value.length <= 4)
        return [key, '****']

      return [key, `${value.slice(0, 2)}****${value.slice(-2)}`]
    }),
  )
}
