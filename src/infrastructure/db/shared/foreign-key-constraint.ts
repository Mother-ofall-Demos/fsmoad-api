import { ForeignKeyConstraintError } from 'sequelize';

export function foreignKeyConstraintName(error: unknown, table: string): string | undefined {
    if (!(error instanceof ForeignKeyConstraintError)) {
        return undefined;
    }

    const failedTable =
        'table' in error.parent && typeof error.parent.table === 'string'
            ? error.parent.table
            : error.table;
    if (failedTable && failedTable !== table) {
        return undefined;
    }
    return 'constraint' in error.parent && typeof error.parent.constraint === 'string'
        ? error.parent.constraint
        : error.index;
}

/** Match only known child-table constraints, without parsing SQL or rejected values. */
export function foreignKeyConstraintField<TField extends string>(
    error: unknown,
    table: string,
    constraints: Readonly<Record<TField, string>>
): TField | undefined {
    const constraint = foreignKeyConstraintName(error, table);
    if (constraint === undefined) {
        return undefined;
    }
    return (Object.keys(constraints) as TField[]).find(
        (field) => constraint === constraints[field]
    );
}
