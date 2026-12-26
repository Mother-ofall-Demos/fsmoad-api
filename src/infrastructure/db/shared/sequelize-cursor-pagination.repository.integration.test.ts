import { describe, expect, test } from 'vitest';

import {
    createCursorPaginationIntegrationFixture,
    cursorPaginationMapper as mapper,
    ExampleRepository,
} from '../../../../test/helpers/fixtures/integration/cursor-pagination.helper.ts';
import { useIntegrationFixture } from '../../../../test/helpers/shared/integration-fixture.helper.ts';
import type { CursorPaginationInput } from '../../../domain/schemas/cursor-pagination.schema.ts';
import type { OrderClause } from '../../../domain/schemas/order.schema.ts';

const orderScenarios: { order?: OrderClause[]; expected: number[] }[] = [
    { expected: [1, 2, 3, 4, 5, 6] },
    {
        order: [
            { field: 'name', direction: 'ASC' },
            { field: 'createdAt', direction: 'DESC' },
        ],
        expected: [3, 5, 1, 2, 4, 6],
    },
    {
        order: [
            { field: 'name', direction: 'DESC' },
            { field: 'createdAt', direction: 'ASC' },
        ],
        expected: [6, 4, 1, 2, 5, 3],
    },
    {
        order: [
            { field: 'name', direction: 'ASC' },
            { field: 'id', direction: 'DESC' },
        ],
        expected: [3, 5, 2, 1, 6, 4],
    },
];

describe('sequelize cursor pagination with PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(createCursorPaginationIntegrationFixture);

    test.each(
        orderScenarios.flatMap((scenario) =>
            (['next', 'previous'] as const).map((direction) => ({ ...scenario, direction }))
        )
    )(
        'traverses both directions without skips or duplicates (%j)',
        async ({ order, expected, direction }) => {
            // ARRANGE
            const { records, repository } = integrationFixture();
            const expectedIds = expected.map((number) => records[number - 1]!.id);
            let input: CursorPaginationInput = { limit: 2, order, direction };
            const actual: string[] = [];
            // ACT
            for (let index = 0; index < records.length; index++) {
                const page = await repository.getAll('tenant-a', input);
                const ids = page.data.map(({ id }) => id.value);
                expect(page.pagination[direction === 'next' ? 'hasPrevious' : 'hasNext']).toBe(
                    index > 0
                );
                expect(page.pagination.next !== null).toBe(page.pagination.hasNext);
                expect(page.pagination.previous !== null).toBe(page.pagination.hasPrevious);
                if (direction === 'next') actual.push(...ids);
                else actual.unshift(...ids);
                const cursor = page.pagination[direction];
                if (cursor === null) break;
                input = {
                    ...input,
                    cursorId: cursor.id,
                    cursorCreatedAt: new Date(cursor.createdAt),
                };
            }
            // ASSERT
            expect(actual).toEqual(expectedIds);
        }
    );

    test('rejects unknown, mismatched, cross-tenant, and filtered-out cursors', async () => {
        // ARRANGE
        const { records, repository } = integrationFixture();
        const first = records[0]!;
        const other = records[6]!;
        const invalidCursors = [
            { cursorId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc99', cursorCreatedAt: first.createdAt },
            { cursorId: first.id, cursorCreatedAt: new Date(0) },
            { cursorId: other.id, cursorCreatedAt: other.createdAt },
        ];
        // ACT
        for (const input of invalidCursors) {
            await expect(repository.getAll('tenant-a', input)).rejects.toThrow(
                'Cursor does not match a record in this collection'
            );
        }
        // ASSERT
        await expect(
            repository.listByName('alpha', { cursorId: first.id, cursorCreatedAt: first.createdAt })
        ).rejects.toThrow('Cursor does not match a record in this collection');
    });

    test('shares the bound transaction across inherited writes and cursor reads', async () => {
        // ARRANGE
        const { records, repository, connection, model } = integrationFixture();
        // ACT
        await connection.transaction(async (transaction) => {
            const transactional = new ExampleRepository(model, transaction);
            const entity = mapper.toDomain({
                ...records[0]!,
                id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc98',
            });
            await transactional.insert('tenant-a', entity);
            const inside = await transactional.getAll('tenant-a', {
                cursorId: entity.id.value,
                cursorCreatedAt: entity.createdAt,
                direction: 'previous',
            });
            expect(inside.data).toHaveLength(6);
            const outside = await repository.getAll('tenant-a');
            expect(outside.data).toHaveLength(6);
            expect(inside.pagination).toEqual({
                limit: 20,
                hasNext: true,
                hasPrevious: false,
                next: { id: records[5]!.id, createdAt: records[5]!.createdAt.toISOString() },
                previous: null,
            });
        });
        const committed = await repository.getAll('tenant-a');
        // ASSERT
        expect(committed.data).toHaveLength(7);
    });
});
