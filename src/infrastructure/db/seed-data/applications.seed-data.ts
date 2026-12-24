import { APPLICATION_STATUS } from '../../../domain/types/application/status.type.ts';

/** Stable fixture identities let the undo operation target only these demo records. */
export const DEMO_APPLICATIONS = [
    {
        id: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
        name: 'Demo Active Application',
        status: APPLICATION_STATUS.ACTIVE,
    },
    {
        id: '8b376e46-c2fc-4f75-a224-5e11f8cf0102',
        name: 'Demo Suspended Application',
        status: APPLICATION_STATUS.SUSPENDED,
    },
    {
        id: '8b376e46-c2fc-4f75-a224-5e11f8cf0103',
        name: 'Demo Deleted Application',
        status: APPLICATION_STATUS.DELETED,
    },
] as const;
