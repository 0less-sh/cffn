/* oxlint-disable vitest/max-expects, vitest/require-mock-type-parameters -- Test bodies intentionally group assertions and use untyped spy mocks. */

import { describe, expect, expectTypeOf, it, vi } from "vite-plus/test";

import {
    createMockDurableObjectState,
    createTestDoCtx,
} from "../testing/durable-object.ts";
import { type DoContext, type DoDefinition, durableObject } from "./define.ts";
import { DO_DEFINITION, type DoMethods } from "./rpc.ts";

interface TestEnv {
    readonly GREETING: string;
}

interface CounterVars {
    hits: number;
}

const state = () => createMockDurableObjectState();
const env: TestEnv = { GREETING: "hello" };

const Counter = durableObject({
    vars: (): CounterVars => ({ hits: 0 }),
    init: (context) => {
        context.vars.hits = 10;
    },
    methods: {
        increment(context, by: number) {
            context.vars.hits += by;

            return context.vars.hits;
        },
        async greet(context, name: string) {
            return `${context.env.GREETING}, ${name}: ${context.vars.hits}`;
        },
        contextInfo(context) {
            return {
                id: context.id.toString(),
                hasStorage: typeof context.storage.get === "function",
            };
        },
    },
});

describe(durableObject, () => {
    it("exposes typed RPC methods that return promises", async () => {
        const counter = new Counter(state(), env);

        const result = counter.increment(2);

        expect(result).toBeInstanceOf(Promise);
        await expect(result).resolves.toBe(12);
        await expect(counter.increment(3)).resolves.toBe(15);
        await expect(counter.greet("Ada")).resolves.toBe("hello, Ada: 15");
    });

    it("passes a per-instance context with env and storage", async () => {
        const counter = new Counter(state(), env);

        const info = await counter.contextInfo();

        expect(info.id).toBe("test");
        expect(info.hasStorage).toBeTruthy();
    });

    it("exposes the raw DurableObjectState as context.ctx", async () => {
        const Probe = durableObject({
            methods: {
                raw({ ctx }) {
                    return ctx;
                },
            },
        });

        const mockState = state();
        const instance = new Probe(mockState, env);

        await expect(instance.raw()).resolves.toBe(mockState);
    });

    it("accepts a plain object for vars and clones it per instance", async () => {
        const Template = durableObject({
            vars: { hits: 0, tags: [] as string[] },
            methods: {
                hit(context) {
                    context.vars.hits += 1;
                    context.vars.tags.push("hit");

                    return context.vars;
                },
            },
        });

        const first = new Template(state(), env);
        const second = new Template(state(), env);

        await expect(first.hit()).resolves.toStrictEqual({
            hits: 1,
            tags: ["hit"],
        });
        await expect(second.hit()).resolves.toStrictEqual({
            hits: 1,
            tags: ["hit"],
        });
    });

    it("rejects non-cloneable vars values with a factory hint", () => {
        expect(() =>
            durableObject({
                // Functions are not structured-cloneable.
                vars: { fn: () => 1 },
                methods: {},
            })
        ).toThrow(/not structured-cloneable/u);
    });

    it("keeps vars scoped to one instance", async () => {
        const first = new Counter(state(), env);
        const second = new Counter(state(), env);

        await first.increment(1);
        await first.increment(1);
        await second.increment(5);

        await expect(first.increment(0)).resolves.toBe(12);
        await expect(second.increment(0)).resolves.toBe(15);
    });

    it("runs init inside blockConcurrencyWhile before RPCs", () => {
        const mockState = state();
        const spy = vi.spyOn(mockState, "blockConcurrencyWhile");

        new Counter(mockState, env);

        expect(spy).toHaveBeenCalledOnce();
    });

    it("skips blockConcurrencyWhile when vars are synchronous and init is absent", async () => {
        const Fast = durableObject({
            vars: { hits: 0 },
            methods: {
                increment({ vars }) {
                    vars.hits += 1;

                    return vars.hits;
                },
            },
        });

        const mockState = state();
        const spy = vi.spyOn(mockState, "blockConcurrencyWhile");
        const instance = new Fast(mockState, env);

        expect(spy).not.toHaveBeenCalled();
        await expect(instance.increment()).resolves.toBe(1);
    });

    it("returns promises and rejects sync handler errors on the fast path", async () => {
        const Fast = durableObject({
            vars: () => ({ hits: 0 }),
            methods: {
                increment({ vars }) {
                    vars.hits += 1;

                    return vars.hits;
                },
                fail() {
                    throw new Error("sync failure");
                },
            },
        });

        const mockState = state();
        const spy = vi.spyOn(mockState, "blockConcurrencyWhile");
        const instance = new Fast(mockState, env);

        expect(spy).not.toHaveBeenCalled();

        const result = instance.increment();
        expect(result).toBeInstanceOf(Promise);
        await expect(result).resolves.toBe(1);
        await expect(instance.fail()).rejects.toThrow("sync failure");
    });

    it("exposes the context synchronously when init is synchronous", async () => {
        const events: string[] = [];

        const SyncInit = durableObject({
            vars: { hits: 0 },
            init: ({ vars }) => {
                events.push("init");
                vars.hits = 1;
            },
            methods: {
                read({ vars }) {
                    events.push("read");

                    return vars.hits;
                },
            },
        });

        const mockState = state();
        const spy = vi.spyOn(mockState, "blockConcurrencyWhile");
        const instance = new SyncInit(mockState, env);
        const result = instance.read();

        expect(spy).toHaveBeenCalledOnce();
        expect(events).toStrictEqual(["init", "read"]);
        await expect(result).resolves.toBe(1);
    });

    it("blocks RPCs until an async init resolves", async () => {
        const { promise: gate, resolve: release } =
            Promise.withResolvers<void>();

        let initialized = false;

        const Slow = durableObject({
            init: async () => {
                await gate;
                initialized = true;
            },
            methods: {
                status: () => initialized,
            },
        });

        const instance = new Slow(state(), env);
        const result = instance.status();

        await expect(
            Promise.race([result, Promise.resolve("pending")])
        ).resolves.toBe("pending");

        release();

        await expect(result).resolves.toBeTruthy();
    });

    it("supports setup as an alias for init", async () => {
        const Setup = durableObject({
            vars: () => ({ ready: false }),
            setup: (context) => {
                context.vars.ready = true;
            },
            methods: {
                isReady: (context) => context.vars.ready,
            },
        });

        const instance = new Setup(state(), env);

        await expect(instance.isReady()).resolves.toBeTruthy();
    });

    it("supports the direct definition form", async () => {
        const Direct = durableObject({
            vars: () => ({ pings: 0 }),
            methods: {
                ping(context) {
                    context.vars.pings += 1;

                    return context.vars.pings;
                },
            },
        });

        const test = createTestDoCtx(Direct);

        await expect(test.call("ping")).resolves.toBe(1);
        await expect(test.call("ping")).resolves.toBe(2);
    });

    it("types every handler with this: void", () => {
        type Definition = DoDefinition<
            TestEnv,
            CounterVars,
            DoMethods<DoContext<TestEnv, CounterVars>>
        >;

        type WebSocketMessage = NonNullable<
            NonNullable<Definition["websocket"]>["message"]
        >;

        // oxlint-disable-next-line anti-slop/require-readable-spacing -- type-level assertions read as one block.
        expectTypeOf<
            ThisParameterType<NonNullable<Definition["init"]>>
        >().toEqualTypeOf<void>();
        expectTypeOf<
            ThisParameterType<NonNullable<Definition["alarm"]>>
        >().toEqualTypeOf<void>();
        expectTypeOf<
            ThisParameterType<NonNullable<Definition["fetch"]>>
        >().toEqualTypeOf<void>();
        expectTypeOf<
            ThisParameterType<NonNullable<Definition["connect"]>>
        >().toEqualTypeOf<void>();
        expectTypeOf<
            ThisParameterType<WebSocketMessage>
        >().toEqualTypeOf<void>();
        expectTypeOf<
            ThisParameterType<
                DoMethods<DoContext<TestEnv, CounterVars>>[string]
            >
        >().toEqualTypeOf<void>();
    });

    it("runs every handler with an undefined this", async () => {
        const methods: unknown[] = [];
        const lifecycles: unknown[] = [];
        const websockets: unknown[] = [];
        const contexts: unknown[] = [];

        const Probe = durableObject({
            vars: () => ({ hits: 0 }),
            init(context) {
                // `this` is `void`, which is assignable to `unknown`, so the
                // receiver can be captured and asserted at runtime.
                lifecycles.push(this);
                contexts.push(context);
            },
            alarm(context) {
                lifecycles.push(this);
                contexts.push(context);
            },
            fetch(context) {
                lifecycles.push(this);
                contexts.push(context);

                return new Response(String(context.vars.hits));
            },
            connect(context) {
                lifecycles.push(this);
                contexts.push(context);
            },
            methods: {
                increment(context) {
                    methods.push(this);
                    contexts.push(context);

                    return context.vars.hits + 1;
                },
            },
            websocket: {
                message(context) {
                    websockets.push(this);
                    contexts.push(context);
                },
                close(context) {
                    websockets.push(this);
                    contexts.push(context);
                },
                error(context) {
                    websockets.push(this);
                    contexts.push(context);
                },
            },
        });

        const test = createTestDoCtx(Probe, { env });

        await test.ready;

        await test.call("increment");

        await test.alarm();

        await test.fetch(new Request("https://example.com/"));

        await test.connect({} as Socket);

        await test.websocket.message({} as WebSocket, "ping");

        await test.websocket.close({} as WebSocket, 1000, "", true);

        await test.websocket.error({} as WebSocket, new Error("boom"));

        expect(methods).toStrictEqual([undefined]);
        expect(lifecycles).toStrictEqual([
            undefined,
            undefined,
            undefined,
            undefined,
        ]);
        expect(websockets).toStrictEqual([undefined, undefined, undefined]);
        expect(contexts).toHaveLength(8);
        expect(
            contexts.every((context) => context === test.context)
        ).toBeTruthy();
    });

    it("supports plain object methods with contextual typing", async () => {
        const Factory = durableObject({
            vars: () => ({ total: 0 }),
            methods: {
                add(context, a: number, b: number) {
                    context.vars.total += a + b;

                    return context.vars.total;
                },
            },
        });

        const instance = new Factory(state(), env);

        await expect(instance.add(2, 3)).resolves.toBe(5);
        await expect(instance.add(1, 1)).resolves.toBe(7);
    });

    it("wires connect, alarm, fetch, and WebSocket handlers", async () => {
        const Events = durableObject({
            vars: () => ({
                connections: 0,
                alarms: 0,
                messages: [] as string[],
                closed: 0,
                errors: 0,
            }),
            connect: (context) => {
                context.vars.connections++;
            },
            alarm: async (context, info) => {
                context.vars.alarms++;
                await context.storage.put(
                    "lastAlarm",
                    info?.scheduledTime ?? 0
                );
            },
            fetch: (context, request) =>
                new Response(
                    `${context.env.GREETING}:${new URL(request.url).pathname}`
                ),
            websocket: {
                message: (context, _ws, message) => {
                    if (typeof message === "string") {
                        context.vars.messages.push(message);
                    }
                },
                close: (context) => {
                    context.vars.closed++;
                },
                error: (context) => {
                    context.vars.errors++;
                },
            },
            methods: {
                snapshot: (context) => context.vars,
            },
        });

        const mockState = state();
        const instance = new Events(mockState, env);

        await instance.connect?.({} as Socket);

        await instance.alarm?.({
            isRetry: false,
            retryCount: 0,
            scheduledTime: 1234,
        });

        const response = await instance.fetch?.(
            new Request("https://x.test/path")
        );

        await expect(response?.text()).resolves.toBe("hello:/path");
        await expect(mockState.storage.get("lastAlarm")).resolves.toBe(1234);

        const fakeSocket = {} as WebSocket;
        await instance.webSocketMessage?.(fakeSocket, "ping");
        await instance.webSocketClose?.(fakeSocket, 1000, "done", true);
        await instance.webSocketError?.(fakeSocket, new Error("boom"));

        await expect(instance.snapshot()).resolves.toStrictEqual({
            connections: 1,
            alarms: 1,
            messages: ["ping"],
            closed: 1,
            errors: 1,
        });
    });

    it("forwards platform arguments unchanged to lifecycle handlers", async () => {
        const request = new Request("https://x.test/args");
        const socket = {} as Socket;
        const ws = {} as WebSocket;
        const error = new Error("boom");

        const alarmInfo = {
            isRetry: true,
            retryCount: 2,
            scheduledTime: 99,
        };

        const seen: unknown[] = [];

        const Args = durableObject({
            alarm: (_context, info) => {
                seen.push(info);
            },
            fetch: (_context, incoming) => {
                seen.push(incoming);

                return new Response("ok");
            },
            connect: (_context, connection) => {
                seen.push(connection);
            },
            websocket: {
                message: (_context, webSocket, message) => {
                    seen.push(webSocket, message);
                },
                close: (_context, webSocket, code, reason, wasClean) => {
                    seen.push(webSocket, code, reason, wasClean);
                },
                error: (_context, webSocket, websocketError) => {
                    seen.push(webSocket, websocketError);
                },
            },
            methods: {},
        });

        const instance = new Args(state(), env);

        await instance.alarm?.(alarmInfo);
        await instance.fetch?.(request);
        await instance.connect?.(socket);
        await instance.webSocketMessage?.(ws, "text");
        await instance.webSocketMessage?.(ws, new ArrayBuffer(4));
        await instance.webSocketClose?.(ws, 1001, "away", false);
        await instance.webSocketError?.(ws, error);

        expect(seen).toStrictEqual([
            alarmInfo,
            request,
            socket,
            ws,
            "text",
            ws,
            expect.any(ArrayBuffer),
            ws,
            1001,
            "away",
            false,
            ws,
            error,
        ]);
    });

    it("blocks every lifecycle handler until async init resolves", async () => {
        const { promise: gate, resolve: release } =
            Promise.withResolvers<void>();

        const events: string[] = [];

        const Blocked = durableObject({
            init: async () => {
                await gate;
                events.push("init");
            },
            alarm: () => {
                events.push("alarm");
            },
            fetch: () => {
                events.push("fetch");

                return new Response("ok");
            },
            connect: () => {
                events.push("connect");
            },
            websocket: {
                message: () => {
                    events.push("message");
                },
                close: () => {
                    events.push("close");
                },
                error: () => {
                    events.push("error");
                },
            },
            methods: {
                rpc: () => {
                    events.push("rpc");
                },
            },
        });

        // Every hook is present on the compiled prototype; the final
        // `events` assertion catches omissions. The cast exposes them as
        // non-optional so the invocation array is entirely Promise-typed.
        interface LifecycleInstance {
            readonly rpc: () => Promise<void>;
            readonly alarm: () => Promise<void>;
            readonly fetch: (request: Request) => Promise<Response>;
            readonly connect: (socket: Socket) => Promise<void>;
            readonly webSocketMessage: (
                ws: WebSocket,
                message: string | ArrayBuffer
            ) => Promise<void>;
            readonly webSocketClose: (
                ws: WebSocket,
                code: number,
                reason: string,
                wasClean: boolean
            ) => Promise<void>;
            readonly webSocketError: (
                ws: WebSocket,
                error: unknown
            ) => Promise<void>;
        }

        const instance = new Blocked(
            state(),
            env
        ) as unknown as LifecycleInstance;

        const socket = {} as WebSocket;

        const invocations: Promise<unknown>[] = [
            instance.rpc(),
            instance.alarm(),
            instance.fetch(new Request("https://x.test")),
            instance.connect({} as Socket),
            instance.webSocketMessage(socket, "ping"),
            instance.webSocketClose(socket, 1000, "done", true),
            instance.webSocketError(socket, new Error("boom")),
        ];

        await expect(
            Promise.race([Promise.all(invocations), Promise.resolve("pending")])
        ).resolves.toBe("pending");
        expect(events).toStrictEqual([]);

        release();

        await Promise.all(invocations);
        expect(events).toStrictEqual([
            "init",
            "rpc",
            "alarm",
            "fetch",
            "connect",
            "message",
            "close",
            "error",
        ]);
    });

    it("surfaces init failures through lifecycle handlers", async () => {
        const Broken = durableObject({
            init: () => {
                throw new Error("init failed");
            },
            alarm: () => {},
            fetch: () => new Response("ok"),
            connect: () => {},
            websocket: {
                message: () => {},
                close: () => {},
                error: () => {},
            },
            methods: {
                ping: () => "pong",
            },
        });

        const instance = new Broken(state(), env);
        const socket = {} as WebSocket;

        await expect(instance.ping()).rejects.toThrow("init failed");
        await expect(instance.alarm?.()).rejects.toThrow("init failed");
        await expect(
            instance.fetch?.(new Request("https://x.test"))
        ).rejects.toThrow("init failed");
        await expect(instance.connect?.({} as Socket)).rejects.toThrow(
            "init failed"
        );
        await expect(
            instance.webSocketMessage?.(socket, "ping")
        ).rejects.toThrow("init failed");
        await expect(
            instance.webSocketClose?.(socket, 1000, "done", true)
        ).rejects.toThrow("init failed");
        await expect(
            instance.webSocketError?.(socket, new Error("boom"))
        ).rejects.toThrow("init failed");
    });

    it("fails construction when the vars factory throws", () => {
        const BrokenVars = durableObject({
            vars: () => {
                throw new Error("vars failed");
            },
            methods: {},
        });

        expect(() => new BrokenVars(state(), env)).toThrow("vars failed");
    });

    it("awaits an async vars factory before init and handlers", async () => {
        const events: string[] = [];

        const AsyncVars = durableObject({
            vars: async (doState: DurableObjectState, doEnv: TestEnv) => {
                events.push("vars:start");

                const hits = (await doState.storage.get<number>("hits")) ?? 0;

                events.push("vars:end");

                return { greeting: doEnv.GREETING, hits };
            },
            init: ({ vars }) => {
                events.push("init");
                vars.hits += 1;
            },
            methods: {
                read({ vars }) {
                    events.push("read");

                    return vars.hits;
                },
            },
        });

        const mockState = state();
        await mockState.storage.put("hits", 4);

        const instance = new AsyncVars(mockState, env);

        await expect(instance.read()).resolves.toBe(5);
        expect(events).toStrictEqual([
            "vars:start",
            "vars:end",
            "init",
            "read",
        ]);
    });

    it("waits for a promise-returning vars factory before handlers", async () => {
        const deferredVars = Promise.withResolvers<{ hits: number }>();

        const Deferred = durableObject({
            // oxlint-disable-next-line typescript/promise-function-async -- Exercise a non-async factory that returns a promise.
            vars: () => deferredVars.promise,
            methods: {
                read({ vars: value }) {
                    return value.hits;
                },
            },
        });

        const mockState = state();
        const spy = vi.spyOn(mockState, "blockConcurrencyWhile");
        const instance = new Deferred(mockState, env);

        expect(spy).toHaveBeenCalledOnce();

        const result = instance.read();

        await expect(
            Promise.race([result, Promise.resolve("pending")])
        ).resolves.toBe("pending");

        deferredVars.resolve({ hits: 4 });
        await expect(result).resolves.toBe(4);
    });

    it("surfaces async vars failures through the first handler", async () => {
        const BrokenVars = durableObject({
            vars: async () => {
                throw new Error("async vars failed");
            },
            methods: {
                read: () => 1,
            },
        });

        const instance = new BrokenVars(state(), env);

        await expect(instance.read()).rejects.toThrow("async vars failed");
    });

    it("propagates errors thrown by lifecycle handlers", async () => {
        const FailLifecycle = durableObject({
            alarm: () => {
                throw new Error("alarm failed");
            },
            fetch: () => {
                throw new Error("fetch failed");
            },
            connect: () => {
                throw new Error("connect failed");
            },
            websocket: {
                message: () => {
                    throw new Error("message failed");
                },
                close: () => {
                    throw new Error("close failed");
                },
                error: () => {
                    throw new Error("error failed");
                },
            },
            methods: {},
        });

        const instance = new FailLifecycle(state(), env);
        const socket = {} as WebSocket;

        await expect(instance.alarm?.()).rejects.toThrow("alarm failed");
        await expect(
            instance.fetch?.(new Request("https://x.test"))
        ).rejects.toThrow("fetch failed");
        await expect(instance.connect?.({} as Socket)).rejects.toThrow(
            "connect failed"
        );
        await expect(
            instance.webSocketMessage?.(socket, "ping")
        ).rejects.toThrow("message failed");
        await expect(
            instance.webSocketClose?.(socket, 1000, "done", true)
        ).rejects.toThrow("close failed");
        await expect(
            instance.webSocketError?.(socket, new Error("boom"))
        ).rejects.toThrow("error failed");
    });

    it("re-runs init and resets vars when the instance restarts", async () => {
        const Restart = durableObject({
            vars: () => ({ hits: 0 }),
            init: async (context) => {
                const constructions =
                    (await context.storage.get<number>("constructions")) ?? 0;

                await context.storage.put("constructions", constructions + 1);
                context.vars.hits = 100;
            },
            methods: {
                bump: (context) => ++context.vars.hits,
            },
        });

        const mockState = state();
        const first = new Restart(mockState, env);

        await expect(first.bump()).resolves.toBe(101);

        // Hibernation/eviction drops the instance; the next event constructs
        // a new one against the same storage.
        const second = new Restart(mockState, env);

        await expect(second.bump()).resolves.toBe(101);
        await expect(mockState.storage.get("constructions")).resolves.toBe(2);
    });

    it("keeps setup from overriding init", async () => {
        const Both = durableObject({
            vars: () => ({ source: "none" }),
            init: (context) => {
                context.vars.source = "init";
            },
            setup: (context) => {
                context.vars.source = "setup";
            },
            methods: {
                source: (context) => context.vars.source,
            },
        });

        await expect(new Both(state(), env).source()).resolves.toBe("init");
    });

    it("rejects calls on instances not constructed by the class", async () => {
        const orphan = Object.create(Counter.prototype) as {
            increment: (by: number) => Promise<number>;
        };

        await expect(orphan.increment(1)).rejects.toThrow(
            /not constructed by the compiled class/u
        );
    });

    it("rejects every reserved lifecycle and stub name as a method", () => {
        const reserved = [
            "fetch",
            "connect",
            "alarm",
            "webSocketMessage",
            "webSocketClose",
            "webSocketError",
            "dup",
            "constructor",
        ];

        for (const name of reserved) {
            expect(() =>
                durableObject({
                    methods: { [name]: () => {} },
                })
            ).toThrow(/reserved/u);
        }

        for (const name of ["id", "name"]) {
            expect(() =>
                durableObject({
                    methods: { [name]: () => {} },
                })
            ).toThrow(/stub/u);
        }

        // oxlint-disable-next-line unicorn/no-thenable -- verifying the guard for this reserved name is intentional.
        const thenName = "then";

        expect(() =>
            durableObject({
                methods: { [thenName]: () => {} },
            })
        ).toThrow(/thenable/u);
    });

    it("defaults vars to undefined when the definition has none", async () => {
        const Bare = durableObject({
            methods: {
                read: (context) => context.vars,
            },
        });

        await expect(new Bare(state(), env).read()).resolves.toBeUndefined();
    });

    it("passes the state and env to a vars factory without cloning its result", async () => {
        const seen: unknown[] = [];

        const Factory = durableObject({
            vars: (doState: DurableObjectState, doEnv: TestEnv) => {
                seen.push(doState, doEnv);

                return { greet: () => `hi, ${doEnv.GREETING}` };
            },
            methods: {
                greet: (context) => context.vars.greet(),
            },
        });

        const test = createTestDoCtx(Factory, { env });

        await expect(test.call("greet")).resolves.toBe("hi, hello");
        expect(test.context.ctx).toBe(seen[0]);
        expect(seen[1]).toBe(env);
    });

    it("stores the source definition on the compiled class", () => {
        const vars = (): CounterVars => ({ hits: 0 });

        const methods = {
            hit: (context: DoContext<TestEnv, CounterVars>) =>
                context.vars.hits,
        };

        const Compiled = durableObject({ vars, methods });
        const compiled = Compiled[DO_DEFINITION];

        const descriptor = Object.getOwnPropertyDescriptor(
            Compiled,
            DO_DEFINITION
        );

        expect(compiled?.vars).toBe(vars);
        expect(compiled?.methods).toBe(methods);
        expect(descriptor).toBeDefined();
        expect(descriptor?.enumerable).toBeFalsy();
    });
});
