import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import { generateOGImage } from "fumadocs-ui/og/takumi";

import { appName } from "@/lib/shared";
import { source } from "@/lib/source";

export const prerender = true;

export const getStaticPaths = (() =>
    source.getPages().map((page) => ({
        params: { slug: decodeURI(page.slugs.join("/")) || undefined },
        props: { page },
    }))) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = ({ props: { page } }) =>
    generateOGImage({
        title: page.data.title,
        description: page.data.description,
        site: appName,
        format: "webp",
    });
