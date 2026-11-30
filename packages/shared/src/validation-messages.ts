import type { z } from 'zod';

export const ValidationMessage = {
  productType: 'Must be one of: Electronics, Books, Clothing',
  searchTooLong: 'Must be at most 100 characters',
  productId: 'Must be a positive integer',
  imageUrl: 'Must be an http or https URL',
  required: 'Required',
  unknownField: 'Unknown field',
  jsonObject: 'Must be a JSON object',
  nameText: 'Must be text',
  nameEmpty: 'Must not be empty',
  priceNumber: 'Must be a number',
  priceNegative: 'Must not be negative',
  singleValue: 'Must be a single text value',
} as const;

/** Error customiser: a missing value reads "Required", anything else gets `message`. */
export const requiredOr =
  (message: string) =>
  (issue: z.core.$ZodRawIssue): string =>
    issue.input === undefined ? ValidationMessage.required : message;
