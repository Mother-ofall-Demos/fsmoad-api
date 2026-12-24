import { Sequelize } from 'sequelize';

export interface DatabaseOptions {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
    timezone: string;
    dialectOptions: { options: string };
    logging: false | ((sql: string) => void);
}

/** Construction is lazy and does not authenticate, create tables, or run migrations. */
export function createDatabase(options: DatabaseOptions): Sequelize {
    return new Sequelize({ dialect: 'postgres', ...options });
}
