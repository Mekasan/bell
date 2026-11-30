import { z } from 'zod';

const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

/** A blank value (`PORT=` in a dotenv file) counts as unset, so the default applies. */
const withDefault = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankToUndefined, schema);

export const EnvSchema = z.object({
  PORT: withDefault(
    z.coerce
      .number('Must be an integer from 1 to 65535')
      .int('Must be an integer from 1 to 65535')
      .min(1, 'Must be an integer from 1 to 65535')
      .max(65535, 'Must be an integer from 1 to 65535')
      .default(3000),
  ),
  CORS_ORIGIN: withDefault(
    z
      .url({ protocol: /^https?$/i, error: 'Must be an http or https URL' })
      .default('http://localhost:5173'),
  ),
  NODE_ENV: withDefault(
    z
      .enum(['development', 'test', 'production'], {
        error: 'Must be one of: development, test, production',
      })
      .default('development'),
  ),
});
export type Env = z.infer<typeof EnvSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse(raw);
  if (result.success) return result.data;

  const problems = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration. ${problems}`);
}
