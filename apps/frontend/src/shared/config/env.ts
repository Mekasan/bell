import { z } from 'zod';

const EnvSchema = z.object({
  VITE_API_URL: z
    .url({ protocol: /^https?$/ })
    .default('http://localhost:3000/api'),
});
export type Env = z.infer<typeof EnvSchema>;

/** Validates raw env values; throws an error naming every invalid variable. */
export function parseEnv(raw: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse(raw);
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration. ${problems}`);
}

export const env = parseEnv(import.meta.env);
