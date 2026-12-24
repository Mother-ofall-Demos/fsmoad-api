// The npm CLI command passes --options-path because Sequelize only auto-loads .sequelizerc.
const path = require('node:path');

module.exports = {
    config: path.resolve(
        __dirname,
        'src/config/integrations/database/data.database.integrations.config.ts'
    ),
    // Keep generated SQL tooling inside ADR-001's DB adapter boundary so its Sequelize imports pass lint.
    'migrations-path': path.resolve(__dirname, 'src/infrastructure/db/migrations'),
    'seeders-path': path.resolve(__dirname, 'src/infrastructure/db/seeders'),
    'models-path': path.resolve(__dirname, 'src/infrastructure/db/models'),
};
