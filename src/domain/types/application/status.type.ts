export const APPLICATION_STATUS = {
    /**
     * The application is active and fully functional.
     */
    ACTIVE: 'active',

    /**
     * The application is suspended and not currently functional.
     * All the keys associated with the application are disabled and
     * not have any effect until the application is reactivated.
     */
    SUSPENDED: 'suspended',

    /**
     * The application has been deleted and is no longer functional.
     * The application is still exist in the system until it is permanently
     * removed by an admin or the system itself.
     * All the keys associated with the application are disabled and
     * not have any effect.
     */
    DELETED: 'deleted',
} as const;

export type ApplicationStatus = (typeof APPLICATION_STATUS)[keyof typeof APPLICATION_STATUS];
