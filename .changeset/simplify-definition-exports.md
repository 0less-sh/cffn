---
"@cffn/cffn": minor
---

Breaking change: rename the definition factories to drop the `define` prefix.

- `defineDurableObject` → `durableObject`
- `defineWorkflow` → `workflow`
- `defineDynamicWorkflow` → `dynamicWorkflow`

Update imports and call sites, for example `const Counter = durableObject({ ... })`. The previous names are removed; aliases are not provided.
