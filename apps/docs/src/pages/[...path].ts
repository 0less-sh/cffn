import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";

import { basePath } from "@/lib/shared";
import { docsLlms } from "@/lib/source";

export const prerender = true;

export const getStaticPaths = (async () => {
    const files = await docsLlms.files();

    return files.map((path) => {
        const relative =
            basePath && path.startsWith(`${basePath}/`)
                ? path.slice(basePath.length)
                : path;

        return {
            params: { path: relative.replace(/^\//u, "") },
            props: { path },
        };
    });
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = async ({ props: { path } }) => {
    const response = await docsLlms.serve(path);

    if (!response) {
        throw new Error(`LLMs file not found: ${path}`);
    }

    return response;
};
