---
"@cffn/cffn": minor
---

Breaking change: rename the handler context argument from `ctx` to `context`, and the `DoContext` property that exposes Cloudflare's `DurableObjectState` from `state` back to `ctx`.

Handlers now read `context.vars`, `context.storage`, `context.id`, and `context.env`; the raw `DurableObjectState` is `context.ctx`. Destructuring the parameter is supported and inferred, for example `increment({ vars }, by)`. The test harness exposes the context as `test.context` instead of `test.ctx`. Update handlers that reach the raw state, for example `ctx.state.acceptWebSocket(server)` becomes `context.ctx.acceptWebSocket(server)`.
