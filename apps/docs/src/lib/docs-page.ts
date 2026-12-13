import { createServerFn } from "@tanstack/react-start";

import { getPageImageUrl } from "@/lib/shared";
import { source } from "@/lib/source";

export const loadPageTree = createServerFn({
    method: "GET",
}).handler(async () => {
    const pageTree = source.getPageTree();

    return { pageTree: await source.serializePageTree(pageTree) };
});

export const loadDocsPage = createServerFn({
    method: "GET",
})
    .validator((slugs: string[]) => slugs)
    .handler(({ data: slugs }) => {
        const page = source.getPage(slugs);

        if (!page) {
            return null;
        }

        return {
            path: page.path,
            title: page.data.title,
            description: page.data.description,
            markdownUrl: `${page.url}.md`,
            imageUrl: getPageImageUrl(page).url,
        };
    });
