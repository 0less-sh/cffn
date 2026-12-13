/** A value accepted by the Workers RPC structured-clone boundary. */
export type DoSerializable<Value> = Rpc.Serializable<Value>;

/**
 * A Durable Object RPC handler. The generated Durable Object injects `context`
 * as the first argument; callers only supply the remaining arguments.
 *
 * Destructure `context` in the parameter list to take only the fields a
 * handler needs:
 *
 * ```ts
 * increment({ vars }, by: number) {
 *   vars.hits += by;
 *   return vars.hits;
 * }
 * ```
 *
 * Handlers are invoked as plain functions, so `this` is `undefined`; the
 * declared `this: void` makes any use of it a type error.
 */
export type DoHandler<Context, Args extends unknown[], Result> = (
    this: void,
    context: Context,
    ...args: Args
) => Result | Promise<Result>;

/** A method entry in a Durable Object definition. */
export type DoMethodEntry<Context> = DoHandler<Context, never[], unknown>;

/** A map of method names to handlers. */
export type DoMethods<Context> = Record<string, DoMethodEntry<Context>>;

/** The callable surface of one method, with `context` removed and the result awaited. */
export type DoPublicMethod<Entry> = Entry extends (
    context: never,
    ...args: infer Args
) => infer Result
    ? (...args: Args) => Promise<Awaited<Result>>
    : never;

/** Maps a methods record to its public RPC surface. */
export type DoPublicMethods<Methods> = {
    [Key in keyof Methods]: DoPublicMethod<Methods[Key]>;
};

/** Phantom property used to recover methods from a compiled instance. */
export const DO_METHODS: unique symbol = Symbol.for(
    "cffn.durableObject.methods"
);

/** Marks compiled class values with their normalized definition. */
export const DO_DEFINITION: unique symbol = Symbol.for(
    "cffn.durableObject.definition"
);

/**
 * Calls an erased handler with runtime arguments.
 *
 * The cast is required because handlers are stored with `never[]` parameters
 * so that any concrete handler signature remains assignable.
 *
 * @internal
 */
export const invokeMethod = async <Context, Result>(
    handler: DoHandler<Context, never[], unknown>,
    context: Context,
    args: readonly unknown[]
): Promise<Result> => {
    const callable = handler as unknown as (
        context: Context,
        ...args: unknown[]
    ) => Result | Promise<Result>;

    return await callable(context, ...args);
};
