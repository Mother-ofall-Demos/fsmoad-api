import type { EnvironmentConfig } from './environment.config.ts';

export class ApplicationDataConfig {
    public readonly openServerStatement: string;
    public readonly homePageUrL: string;

    public readonly applicationName: string;
    public readonly applicationProvider: string;
    public readonly copyright: {
        statement: string;
        responseStatement: string;
    };

    // Consume validated values so missing variables cannot become undefined application metadata.
    constructor(environment: EnvironmentConfig) {
        this.applicationName = environment.APPLICATION_NAME;
        this.applicationProvider = environment.APPLICATION_PROVIDER;

        this.openServerStatement = `${this.applicationName} - Copyright 20[2-9][0-9] - ${this.applicationProvider}`;
        this.homePageUrL = environment.HOME_PAGE_URL;

        const year = new Date().getUTCFullYear();
        this.copyright = {
            statement: `${this.applicationProvider} Limited © 2024 - ${year} | All Rights Reserved.`,
            responseStatement: `${this.applicationName} © 2024 - ${year} | ${this.applicationProvider}`,
        };
    }
}
