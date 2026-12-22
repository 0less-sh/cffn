import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";

import { SKILL_SOURCES } from "@/lib/skills";

export const prerender = true;

export const getStaticPaths = (() =>
    [...SKILL_SOURCES].map(([name, source]) => ({
        params: { name, file: "SKILL.md" },
        props: { source },
    }))) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = ({ props: { source } }) =>
    new Response(source, {
        headers: {
            "cache-control": "public, max-age=3600",
            "content-type": "text/markdown; charset=utf-8",
        },
    });
