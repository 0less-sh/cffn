import { describe, expect, expectTypeOf, it } from "vite-plus/test";

import { createTestDoCtx } from "../testing/durable-object.ts";
import { defineDurableObject } from "./define.ts";

describe("destructured handler context", () => {
    it("infers the context fields in methods and lifecycle hooks", async () => {
        const Counter = defineDurableObject({
            vars: () => ({ hits: 0 }),
            init: async ({ storage, vars }) => {
                expectTypeOf(vars).toEqualTypeOf<{ hits: number }>();
                vars.hits = (await storage.get<number>("hits")) ?? 0;
            },
            methods: {
                increment({ ctx, vars }, by: number) {
                    expectTypeOf(vars).toEqualTypeOf<{ hits: number }>();
                    vars.hits += by;

                    return { id: ctx.id.toString(), hits: vars.hits };
                },
            },
        });

        const test = createTestDoCtx(Counter);

        await expect(test.call("increment", 2)).resolves.toStrictEqual({
            id: "test",
            hits: 2,
        });
    });
});
