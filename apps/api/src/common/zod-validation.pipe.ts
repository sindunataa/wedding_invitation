import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { type ApiErrorResponse, toFieldErrors } from '@wedding/types';
import type { z } from 'zod';

/**
 * Validates and normalizes a request part with a shared Zod schema:
 * `@Body(new ZodValidationPipe(registerSchema)) body: RegisterInput`.
 * Failures become 400 with a per-field `errors` list the web forms can show.
 */
export class ZodValidationPipe<TSchema extends z.ZodType>
  implements PipeTransform<unknown, z.output<TSchema>>
{
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.output<TSchema> {
    const result = this.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }
    const body: ApiErrorResponse = {
      statusCode: 400,
      message: 'Data yang dikirim tidak valid',
      error: 'Bad Request',
      errors: toFieldErrors(result.error.issues),
    };
    throw new BadRequestException(body);
  }
}
