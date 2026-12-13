/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_COMING_SOON?: string;
  readonly VITE_LAUNCH_AT?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_WS_URL?: string;
  readonly VITE_ENABLE_MOCKS?: string;
  readonly VITE_FIU_REG_NO?: string;
  readonly VITE_SUPPORT_EMAIL?: string;
  readonly VITE_GRIEVANCE_EMAIL?: string;
  readonly VITE_SITE_URL?: string;
  readonly VITE_IDLE_TIMEOUT_MIN?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
