# cffn (cloudflare functional)

[![CI](https://github.com/RayhanHamada/cffn/actions/workflows/ci.yml/badge.svg)](https://github.com/RayhanHamada/cffn/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/%40cffn%2Fcffn?label=npm)](https://www.npmjs.com/package/@cffn/cffn)
[![npm downloads](https://img.shields.io/npm/dm/%40cffn%2Fcffn)](https://www.npmjs.com/package/@cffn/cffn)
[![license](https://img.shields.io/npm/l/%40cffn%2Fcffn)](https://www.npmjs.com/package/@cffn/cffn)

**Cloudflare state, without the class ceremony.**

A small, functional API over Workers, Durable Objects, and Workflows, inspired by [RivetKit](https://github.com/rivet-dev/rivet/tree/main/rivetkit-typescript). Describe state and behavior in plain objects, and get typed RPC, per-instance vars, lifecycle hooks, and a test harness. Everything compiles to real `DurableObject`, `WorkflowEntrypoint`, and `ExportedHandler` classes.

[**Documentation**](https://rayhanhamada.github.io/cffn/) · [Package README](packages/cffn/README.md) · [Examples](examples/) · [Agent skills](skills/README.md)

```bash
npm install @cffn/cffn
```

## Durable Objects

```ts
import { durableObject, getDoStub } from "@cffn/cffn";

export const Counter = durableObject({
    vars: { hits: 0 },
    methods: {
        increment({ vars }, by: number) {
            vars.hits += by;

            return vars.hits;
        },
    },
});

// After binding `Counter` as the `COUNTER` Durable Object namespace:
const counter = getDoStub(Counter, env.COUNTER, "global");
const hits = await counter.increment(1); // number
```

`Counter` is a real `DurableObject<Env>` subclass — export it and declare the binding like any Durable Object. Inside a definition, `context` is the instance's [`DoContext`](packages/cffn/README.md), not the Worker's `ExecutionContext`; destructure it in the parameter list to take only the fields a handler needs. `getDoStub` removes `context` from every method and types the rest.

## Workflows

```ts
import { workflow, getWorkflowStub } from "@cffn/cffn";

export interface OrderParams {
    readonly orderId: string;
    readonly amount: number;
}

export const OrderWorkflow = workflow<Env, OrderParams>()({
    steps: {
        charge: (wf, amount: number) => `receipt:${amount}`,
    },
    async run(wf) {
        return { receipt: await wf.steps.charge(wf.params.amount) };
    },
});

const orders = getWorkflowStub(OrderWorkflow, env.ORDER_WORKFLOW);
const instance = await orders.create({
    params: { orderId: "order-1", amount: 25 },
});
const { status, output } = await instance.status();
```

`OrderWorkflow` compiles to a `WorkflowEntrypoint<Env, OrderParams>` subclass. `getWorkflowStub` checks `create` params and types `status().output`.

## What you get

- `durableObject` — methods become typed RPC, with per-instance `vars` and every lifecycle hook.
- `workflow` — steps, params, retries, and status output, typed end to end.
- `handlers` — types a Worker default export as an `ExportedHandler` while keeping native argument positions.
- `createTestDoCtx` — unit-test definitions without starting workerd.
- `dynamicWorkflow` — optional Dynamic Workflows dispatcher helpers; install `@cloudflare/dynamic-workflows` and import from `@cffn/cffn/dynamic-workflows`.

## Requirements

- Compatibility date `2024-04-03` or later for JavaScript-native RPC.
- `"types": ["@cloudflare/workers-types"]` wherever `cloudflare:workers` is imported.

## Where to next

- **[Full documentation](https://rayhanhamada.github.io/cffn/)** — guides and every API.
- **[Package README](packages/cffn/README.md)** — install, quick starts, and an API map.
- **[Playground](examples/playground/README.md)** — a runnable plain Worker.
- **[TanStack Start playground](examples/playground-tstart/README.md)** — cffn inside a full-stack app.

## Agent skills

[`skills/`](skills/README.md) ships four agent skills in the [agentskills.io](https://agentskills.io/specification) format, discoverable by the [skills.sh](https://skills.sh) CLI: `cffn-durable-objects`, `cffn-workflows`, `cffn-worker-handlers`, and `cffn-testing`.

```bash
npx skills@latest add rayhanhamada/cffn
```

## Development

```bash
vp install     # installs every workspace; Node and pnpm come from the package.json pins
vp run ready   # build, check, skills, test: the same gate CI runs
```

| Command | Description |
| --- | --- |
| `vp run build` | Build every workspace package, including the Worker types `vp check` reads. |
| `vp check` | Format, lint, and type-check. |
| `vp check --fix` | Format, lint, and type-check, applying every safe fix. |
| `vp run check:skills` | Lint `skills/` with [`skill-check`](https://github.com/thedaviddias/skill-check) (`--strict`). |
| `vp run test` | Test every workspace. |
| `vp run dev` | Run the playground with `cf dev`. |

Package-level scripts work too, for example `vp run @cffn/cffn#test` or `vp run playground#dev`.

`apps/docs` is a Fumadocs site on Astro, statically built and deployed to GitHub Pages by the `docs` job in `.github/workflows/release.yml` when a version is released. Run the **Docs** workflow manually to publish without a release. Run it locally with `vp run docs#dev` (Astro dev server at `http://localhost:4321/cffn/`), build it with `vp run docs#build`, and preview the static output with `vp run docs#preview`.
