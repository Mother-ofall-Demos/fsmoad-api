import * as z from 'zod';

import {
    APPLICATION_TOKEN_KEY_CONSTANT_PREFIX,
    APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT,
    APPLICATION_TOKEN_KEY_HASH_BYTES_LENGTH,
    APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH,
    APPLICATION_TOKEN_KEY_SEPARATOR,
} from '../../constants/application-token.constants.ts';
import { IdSchema } from '../id.schema.ts';
import { ApplicationDTOSchema, ApplicationNameSchema } from './application.schema.ts';

export const ApplicationTokenKeyPrefixSchema = z
    .string()
    .regex(new RegExp(`^[0-9a-f]{${APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH}}$`));
export const ApplicationTokenKeyHashSchema = z
    .instanceof(Buffer)
    .refine((value) => value.length === APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT);
/** Null denotes a credential with no expiration. */
export const ApplicationTokenExpiresAtSchema = z.date().nullable();
export const ApplicationTokenRevokedAtSchema = z.date().nullable();
export const ApplicationTokenLastUsedAtSchema = z.date().nullable();
export const ApplicationTokenCreatedAtSchema = z.date();

/**
 * Random secret.
 * 32 bytes encoded as 64 lowercase hexadecimal characters.
 */
export const ApplicationTokenKeySecretSchema = z
    .string()
    .regex(new RegExp(`^[0-9a-f]{${APPLICATION_TOKEN_KEY_HASH_BYTES_LENGTH}}$`));
/**
 * Complete token:
 * fsmoad_<keyPrefix>_<keySecret>
 */
export const ApplicationTokenSchema = z.templateLiteral([
    APPLICATION_TOKEN_KEY_CONSTANT_PREFIX,
    APPLICATION_TOKEN_KEY_SEPARATOR,
    ApplicationTokenKeyPrefixSchema,
    APPLICATION_TOKEN_KEY_SEPARATOR,
    ApplicationTokenKeySecretSchema,
]);

/** Stored metadata; plaintext tokens and secrets are never persisted. */
export const ApplicationTokenRecordSchema = z.object({
    id: IdSchema,
    applicationId: IdSchema,
    name: ApplicationNameSchema,
    keyPrefix: ApplicationTokenKeyPrefixSchema,
    keyHash: ApplicationTokenKeyHashSchema,
    expiresAt: ApplicationTokenExpiresAtSchema,
    revokedAt: ApplicationTokenRevokedAtSchema,
    lastUsedAt: ApplicationTokenLastUsedAtSchema,
    createdAt: ApplicationTokenCreatedAtSchema,
});

/** Public metadata deliberately omits the digest and the plaintext credential. */
export const ApplicationTokenDTOSchema = ApplicationTokenRecordSchema.omit({
    applicationId: true,
    keyHash: true,
}).extend({
    application: ApplicationDTOSchema.nullable(),
    expiresAt: z.iso
        .datetime()
        .nullable()
        .meta({ description: 'Expiry instant, or null for no expiration.' }),
    revokedAt: z.iso.datetime().nullable(),
    lastUsedAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
});

export const ApplicationTokenCreateSchema = z.object({
    name: ApplicationNameSchema,
    expiresAt: z
        .union([z.date(), z.iso.datetime({ offset: true })])
        .transform((value) => new Date(value))
        .nullable()
        .optional(),
});

export type ApplicationTokenCreate = z.input<typeof ApplicationTokenCreateSchema>;
export type ApplicationTokenRecord = z.output<typeof ApplicationTokenRecordSchema>;
export type ApplicationTokenDTOData = z.output<typeof ApplicationTokenDTOSchema>;
