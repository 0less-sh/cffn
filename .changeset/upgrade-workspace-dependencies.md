---
---

Upgrade workspace tooling and dependencies: TypeScript to 7.1.2 across all packages, `tsrs` 7.1.0 via the catalog and override, `@cloudflare/vite-plugin` to 2.2.2, `@cloudflare/vitest-plugin` to 1.13.2, and `cf` to 1.3.0 in the docs app and playground examples, with matching `minimumReleaseAgeExclude` updates. Replace the deprecated `peerDependencyRules` configuration with a `vitest:peer` override. No publishable package changes.
