/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_WEBHOOK_URL?: string;
  readonly VITE_HIDE_SETTINGS?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
