import type { APIRoute } from "astro";

import { getSkillsIndex } from "@/lib/skills";

export const prerender = true;

export const GET: APIRoute = async () =>
    Response.json(await getSkillsIndex(), {
        headers: { "cache-control": "public, max-age=3600" },
    });
