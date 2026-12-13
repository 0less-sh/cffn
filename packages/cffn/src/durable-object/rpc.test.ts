/* oxlint-disable vitest/max-expects -- Test bodies intentionally group assertions. */

import { describe, expect, it } from "vite-plus/test";

import { createTestDoCtx } from "../testing/durable-object.ts";
import { defineDurableObject } from "./define.ts";
import { invokeMethod } from "./rpc.ts";

interface TestEnv {
    readonly GREETING: string;
}

const env: TestEnv = { GREETING: "hello" };

describe("method invocation", () => {
    it("calls a sync handler with context and the caller arguments", async () => {
        const Counter = defineDurableObject({
            vars: () => ({ value: 0 }),
            methods: {
                add(context, a: number, b: number) {
                    context.vars.value = a + b;

                    return context.vars.value;
                },
            },
        });

        const test = createTestDoCtx(Counter, { env });

        await expect(test.call("add", 2, 3)).resolves.toBe(5);
        expect(test.vars.value).toBe(5);
    });

    it("awaits async handlers and surfaces thrown errors", async () => {
        const Failing = defineDurableObject({
            methods: {
                async fail() {
                    await Promise.resolve();

                    throw new Error("boom");
                },
            },
        });

        const test = createTestDoCtx(Failing, { env });

        await expect(test.call("fail")).rejects.toThrow("boom");
    });

    it("rejects unknown method names", async () => {
        const Counter = defineDurableObject({
            methods: {},
        });

        const test = createTestDoCtx(Counter, { env });

        await expect(
            (test.call as unknown as (name: string) => Promise<unknown>)(
                "missing"
            )
        ).rejects.toThrow(/unknown RPC/u);
    });

    it("passes arguments through invokeMethod unchanged", () => {
        const context = { env };
        const args: unknown[] = [1, "two", { three: true }];

        expect(
            invokeMethod<typeof context, number>(
                (_context, a: number, _b: string, _c: object) => a * 2,
                context,
                args
            )
        ).toBe(2);
    });

    it("forwards an async handler result", async () => {
        const context = { env };

        await expect(
            invokeMethod<typeof context, number>(async () => 2, context, [])
        ).resolves.toBe(2);
    });

    it("exposes handlers only as RPC methods on the compiled instance", async () => {
        const Counter = defineDurableObject({
            vars: () => ({ hits: 0 }),
            methods: {
                hit(context) {
                    context.vars.hits++;

                    return context.vars.hits;
                },
            },
        });

        const test = createTestDoCtx(Counter, { env });

        await expect(test.call("hit")).resolves.toBe(1);
        await expect(test.call("hit")).resolves.toBe(2);
    });
});
