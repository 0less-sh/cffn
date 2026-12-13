---
"@cffn/cffn": minor
---

Allow `vars` factories to be async. cffn awaits the factory inside `blockConcurrencyWhile` before `init` and any handler runs, so it can read `state.storage` or await other setup. `createTestDoCtx` resolves async factories through `test.ready`; await it before reading `test.vars`.
