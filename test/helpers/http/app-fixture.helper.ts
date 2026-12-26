import type { TestContext } from 'vitest';

import { buildTestApp, type TestAppOptions } from './app.helper.ts';

export async function createTestAppFixture(
    context: Pick<TestContext, 'onTestFinished'>,
    options: TestAppOptions = {}
) {
    const app = await buildTestApp(options);
    context.onTestFinished(() => app.close());
    return app;
}
