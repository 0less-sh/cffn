import { createFileRoute, notFound } from "@tanstack/react-router";

import { docsClient } from "@/lib/collections";
import { loadDocsPage, loadPageTree } from "@/lib/docs-page";
import { DocsRouteView } from "@/lib/docs-view";

const Page = () => <DocsRouteView data={Route.useLoaderData()} />;

export const Route = createFileRoute("/docs/$")({
    component: Page,
    loader: async ({ params }) => {
        const slugs = params._splat?.split("/").filter(Boolean) ?? [];

        const [data, { pageTree }] = await Promise.all([
            loadDocsPage({ data: slugs }),
            loadPageTree(),
        ]);

        if (data === null) {
            // oxlint-disable-next-line typescript/only-throw-error -- TanStack Router signals not-found by throwing this object.
            throw notFound();
        }

        await docsClient.getPage(data.path)?.preload();

        return { ...data, pageTree };
    },
    head: ({ loaderData }) => ({
        meta: loaderData
            ? [{ property: "og:image", content: loaderData.imageUrl }]
            : [],
    }),
});
