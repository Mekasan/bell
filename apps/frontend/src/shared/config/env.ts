import { z } from 'zod';

const DEFAULT_API_URL = 'http://localhost:3000/api';

const EnvSchema = z.object({
  VITE_API_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => url.replace(/\/$/, '')),
});
export type Env = z.infer<typeof EnvSchema>;

/** An empty value means "not set", like in a `.env` file with `VITE_API_URL=`. */
function readApiUrl(raw: Record<string, unknown>): unknown {
  const value = raw.VITE_API_URL;
  if (value !== undefined && value !== '') return value;
  const isProduction = raw.PROD === true || raw.MODE === 'production';
  return isProduction ? undefined : DEFAULT_API_URL;
}

/** Validates raw env values; throws an error naming every invalid variable. */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse({ VITE_API_URL: readApiUrl(raw) });
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration. ${problems}`);
}

export const env = parseEnv(import.meta.env);
