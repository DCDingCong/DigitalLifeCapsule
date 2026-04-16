/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_M1_MODEL_API_KEY: string
  readonly VITE_M1_MODEL_BASE_URL: string
  readonly VITE_M1_MODEL_NAME: string
  readonly VITE_M1_MODEL_TEMPERATURE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
