import { DEMO_APPLICATIONS } from './applications.seed-data.ts';

/** These identities and prefixes are stable for targeted undo; the seeder revokes every token. */
export const DEMO_APPLICATION_TOKENS = [
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0201',
        applicationId: DEMO_APPLICATIONS[0].id,
        name: 'Revoked demo token for active application',
        keyPrefix: '0000000000000201',
    },
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0202',
        applicationId: DEMO_APPLICATIONS[1].id,
        name: 'Revoked demo token for suspended application',
        keyPrefix: '0000000000000202',
    },
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0203',
        applicationId: DEMO_APPLICATIONS[2].id,
        name: 'Revoked demo token for deleted application',
        keyPrefix: '0000000000000203',
    },
] as const;
