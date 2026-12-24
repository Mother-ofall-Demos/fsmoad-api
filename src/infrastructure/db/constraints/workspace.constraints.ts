// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const WORKSPACE_CONSTRAINTS = {
    PRIMARY_KEY: 'workspacesPrimaryKey',
    APPLICATION_ID_FOREIGN_KEY: 'workspacesApplicationIdForeignKey',
    TITLE_LENGTH: 'workspacesTitleLength',
    DESCRIPTION_LENGTH: 'workspacesDescriptionLength',
    NAME_VALID: 'workspacesNameValid',
    SLUG_VALID: 'workspacesSlugValid',
    NAME_UNIQUE: 'workspacesNameUnique',
    SLUG_UNIQUE: 'workspacesSlugUnique',
    ID_APPLICATION_ID_UNIQUE: 'workspacesIdApplicationIdUnique',
} as const;

export const WORKSPACE_INDEXES = {
    APPLICATION_ID_INDEX: 'workspacesApplicationIdIndex',
} as const;
