// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const APPLICATION_TOKEN_CONSTRAINTS = {
    PRIMARY_KEY: 'applicationTokensPrimaryKey',
    APPLICATION_ID_FOREIGN_KEY: 'applicationTokensApplicationIdForeignKey',
    NAME_NOT_EMPTY: 'applicationTokensNameNotEmpty',
    KEY_PREFIX_VALID: 'applicationTokensKeyPrefixValid',
    KEY_HASH_LENGTH: 'applicationTokensKeyHashLength',
    KEY_PREFIX_UNIQUE: 'applicationTokensKeyPrefixUnique',
} as const;

export const APPLICATION_TOKEN_INDEXES = {
    APPLICATION_ID_INDEX: 'applicationTokensApplicationIdIndex',
} as const;
