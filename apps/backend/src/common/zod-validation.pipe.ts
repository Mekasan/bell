import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { validationFailed, type ApiErrorDetails } from './app.exception';

export class ZodValidationPipe<
  TSchema extends z.ZodType,
> implements PipeTransform<unknown, z.output<TSchema>> {
  constructor(
    private readonly schema: TSchema,
    private readonly rootPath?: string,
  ) {}

  transform(value: unknown): z.output<TSchema> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw validationFailed(this.toDetails(result.error));
  }

  private toDetails(error: z.ZodError): ApiErrorDetails {
    return error.issues.flatMap((issue) => {
      const path = this.rootPath ? [this.rootPath, ...issue.path] : issue.path;
      // An unexpected field has no path of its own; report each key by name.
      const paths =
        issue.code === 'unrecognized_keys'
          ? issue.keys.map((key) => [...path, key])
          : [path];
      return paths.map((parts) => ({
        path: parts.map(String).join('.'),
        message: issue.message,
      }));
    });
  }
}
