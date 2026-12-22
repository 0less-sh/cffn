// @ts-check
import fumadocs from "@fumadocs/astro";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

const base = process.env.DOCS_BASE ?? "/cffn";

export default defineConfig({
    site: process.env.DOCS_SITE ?? "https://rayhanhamada.github.io",
    base: base || "/",
    output: "static",
    integrations: [
        fumadocs({
            components: "./src/components/mdx.tsx",
        }),
    ],
    vite: {
        plugins: [tailwindcss()],
    },
});
