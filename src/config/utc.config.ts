/** UTC is a system invariant, rather than a deployment-specific timezone setting. */
export const UTC_TIME_ZONE = 'UTC';
export const UTC_DATABASE_OFFSET = '+00:00';
export const UTC_POSTGRES_OPTIONS = '-c timezone=UTC';

// Also covers embedded applications and direct Sequelize CLI invocations.
process.env.TZ = UTC_TIME_ZONE;
