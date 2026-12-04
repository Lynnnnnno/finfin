/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address of finfin's API, e.g. http://localhost:8000. Leave unset to build without AI. */
  readonly VITE_API_URL?: string;
}
