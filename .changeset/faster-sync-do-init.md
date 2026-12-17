---
"@cffn/cffn": patch
---

Speed up Durable Object startup for synchronous `init`/`setup`. When both `vars` and `init` complete without awaiting, cffn stores the context directly after `blockConcurrencyWhile` runs, so handlers skip awaiting an already-resolved gate promise and run immediately. The gate is still registered, and async `vars` or `init` keep the existing blocking behavior.
