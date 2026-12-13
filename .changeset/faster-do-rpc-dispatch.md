---
"@cffn/cffn": patch
---

Reduce Durable Object RPC dispatch overhead. Handler invocation now forwards the handler's result directly instead of passing it through an extra async wrapper; generated methods still return promises, so the public API is unchanged.
