import { defineDurableObject } from "@cffn/cffn";

/** Per-instance vars: lost on eviction, reset on every construction. */
export interface CounterVars {
    hits: number;
    total: number;
    lastAlarmAt: number | null;
    calls: string[];
}

const initialVars: CounterVars = {
    hits: 0,
    total: 0,
    lastAlarmAt: null,
    calls: [],
};

/**
 * A counter that keeps hot state in vars and mirrors the running total to
 * Durable Object storage, so it survives eviction.
 */
export const Counter = defineDurableObject({
    vars: initialVars,

    init: async ({ storage, vars }) => {
        vars.calls.push("init");

        const stored = await storage.get<number>("total");

        if (stored !== undefined) {
            vars.total = stored;
        }
    },

    methods: {
        async increment({ storage, vars }, by: number) {
            vars.hits += by;

            const total = vars.total + by;

            vars.total = total;
            vars.calls.push(`increment:${by}`);
            await storage.put("total", total);

            return { hits: vars.hits, total };
        },

        async reset({ storage, vars }) {
            vars.hits = 0;
            vars.total = 0;
            vars.calls.push("reset");
            await storage.delete("total");
        },

        state({ id, vars }) {
            return {
                id: id.toString(),
                hits: vars.hits,
                total: vars.total,
                lastAlarmAt: vars.lastAlarmAt,
                calls: vars.calls,
            };
        },

        async scheduleReset({ storage }, delayMs: number) {
            const scheduledAt = Date.now() + Math.max(0, delayMs);

            await storage.setAlarm(scheduledAt);

            return { scheduledAt };
        },
    },

    alarm: async ({ storage, vars }) => {
        vars.hits = 0;
        vars.lastAlarmAt = Date.now();
        vars.calls.push("alarm");
        await storage.put("lastAlarmAt", vars.lastAlarmAt);
    },

    fetch: ({ ctx, id, vars }, request) => {
        if (request.headers.get("Upgrade") === "websocket") {
            const pair = new WebSocketPair();
            const [client, server] = Object.values(pair);

            ctx.acceptWebSocket(server);

            return new Response(null, { status: 101, webSocket: client });
        }

        return Response.json({
            id: id.toString(),
            url: request.url,
            hits: vars.hits,
        });
    },

    websocket: {
        message: ({ vars }, ws, message) => {
            vars.hits += 1;
            ws.send(
                JSON.stringify({
                    type: "count",
                    hits: vars.hits,
                    received:
                        message instanceof ArrayBuffer
                            ? new TextDecoder().decode(message)
                            : message,
                })
            );
        },
    },
});
