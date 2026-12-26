export function createHandlerFixture<TDependencies extends object, THandler>(
    Handler: new (dependencies: NoInfer<TDependencies>) => THandler,
    dependencies: TDependencies
) {
    return { ...dependencies, handler: new Handler(dependencies) };
}
