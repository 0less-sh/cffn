---
"@cffn/cffn": patch
---

Speed up Durable Object construction and handler calls. When `vars` resolves synchronously and no `init`/`setup` is defined, cffn skips `blockConcurrencyWhile` and stores the ready context on the instance, so handlers do not await a promise before running.
