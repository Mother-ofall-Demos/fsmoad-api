export interface GeneratedApplicationToken {
    readonly token: string;
    /** Random lookup prefix, without the constant token marker. */
    readonly keyPrefix: string;
    /** SHA-256 digest of the complete token, stored as 32 binary bytes. */
    readonly keyHash: Buffer;
}

export interface ApplicationTokenPort {
    generate(): GeneratedApplicationToken;
    /** Validate both the token's format and its match with a stored digest. */
    validate(token: unknown, keyHash: unknown): boolean;
}
