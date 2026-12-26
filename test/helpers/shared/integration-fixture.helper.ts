import { beforeEach, type TestContext } from 'vitest';

/** Register fresh real-infrastructure setup before each test and expose its result to that case. */
export function useIntegrationFixture<TFixture extends object>(
    create: (context: TestContext) => Promise<TFixture>
) {
    let current: TFixture | undefined;
    beforeEach(async (context) => {
        current = undefined;
        current = await create(context);
    });
    return () => {
        if (current === undefined) throw new Error('Integration fixture is not initialized');
        return current;
    };
}
