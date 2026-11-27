export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromEmail: string;
  fromName: string;
}

export interface ServerConfig {
  port: number;
  host: string;
  nodeEnv: 'development' | 'test' | 'production';
  publicBaseUrl: string;
  apiBasePath: string;
  databaseUrl: string | null;
  cookieName: string;
  cookiePath: string;
  cookieSecure: boolean;
  cookieSameSite: 'Lax' | 'Strict' | 'None';
  sessionTtlDays: number;
  sessionRotateAfterHours: number;
  maxSavePayloadBytes: number;
  maxHistoryPerSlot: number;
  staticDistDir: string | null;
  smtp: SmtpConfig | null;
  exposeDevTokens: boolean;
  trustProxy: boolean;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const nodeEnv =
    env.NODE_ENV === 'production'
      ? 'production'
      : env.NODE_ENV === 'test'
        ? 'test'
        : 'development';

  const parsedPort = Number.parseInt(env.PORT ?? '8787', 10);
  const port = Number.isInteger(parsedPort) && parsedPort >= 0 ? parsedPort : 8787;
  const host = env.HOST ?? '127.0.0.1';
  const publicBaseUrl = (env.PUBLIC_BASE_URL ?? `http://${host}:${port}`).replace(/\/+$/, '');
  const rawApiBasePath = (env.API_BASE_PATH ?? '').trim().replace(/\/+$/, '');
  const apiBasePath = rawApiBasePath
    ? rawApiBasePath.startsWith('/')
      ? rawApiBasePath
      : `/${rawApiBasePath}`
    : '';
  const cookiePath = (env.COOKIE_PATH ?? (apiBasePath || '/')).trim() || '/';
  const databaseUrl = env.DATABASE_URL?.trim() || null;

  const cookieSecure =
    env.COOKIE_SECURE !== undefined
      ? env.COOKIE_SECURE === 'true'
      : nodeEnv === 'production' && publicBaseUrl.startsWith('https://');

  const rawSameSite = env.COOKIE_SAMESITE ?? 'Lax';
  const cookieSameSite: 'Lax' | 'Strict' | 'None' =
    rawSameSite === 'Strict' || rawSameSite === 'None' ? rawSameSite : 'Lax';

  const smtpHost = env.SMTP_HOST?.trim();
  const smtp: SmtpConfig | null = smtpHost
    ? {
        host: smtpHost,
        port: Number.parseInt(env.SMTP_PORT ?? '587', 10) || 587,
        secure: env.SMTP_SECURE === 'true',
        user: env.SMTP_USER ?? '',
        pass: env.SMTP_PASS ?? '',
        fromEmail: env.SMTP_FROM_EMAIL ?? 'noreply@kombiempire.local',
        fromName: env.SMTP_FROM_NAME ?? 'Kombi Empire Harare',
      }
    : null;

  return {
    port,
    host,
    nodeEnv,
    publicBaseUrl,
    apiBasePath,
    databaseUrl,
    cookieName: env.SESSION_COOKIE_NAME ?? 'ke_session',
    cookiePath,
    cookieSecure,
    cookieSameSite,
    sessionTtlDays: Math.max(1, Number.parseInt(env.SESSION_TTL_DAYS ?? '30', 10) || 30),
    sessionRotateAfterHours: Math.max(
      1,
      Number.parseInt(env.SESSION_ROTATE_HOURS ?? '24', 10) || 24
    ),
    maxSavePayloadBytes: Math.max(
      65_536,
      Number.parseInt(env.MAX_SAVE_BYTES ?? String(2 * 1024 * 1024), 10) || 2 * 1024 * 1024
    ),
    maxHistoryPerSlot: 10,
    staticDistDir: env.STATIC_DIST_DIR?.trim() || null,
    smtp,
    exposeDevTokens: nodeEnv !== 'production' && env.EXPOSE_DEV_TOKENS !== 'false',
    trustProxy: env.TRUST_PROXY === 'true',
  };
}
