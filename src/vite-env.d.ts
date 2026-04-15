/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Provider 选择：openai | deepseek | ollama
  readonly VITE_LLM_PROVIDER: string;

  // OpenAI
  readonly VITE_OPENAI_API_KEY: string;
  readonly VITE_OPENAI_BASE_URL: string;
  readonly VITE_OPENAI_MODEL: string;

  // DeepSeek
  readonly VITE_DEEPSEEK_API_KEY: string;
  readonly VITE_DEEPSEEK_BASE_URL: string;
  readonly VITE_DEEPSEEK_MODEL: string;

  // Ollama（本地，无需 API Key）
  readonly VITE_OLLAMA_BASE_URL: string;
  readonly VITE_OLLAMA_MODEL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
