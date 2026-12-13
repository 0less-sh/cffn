import { useFumadocsLoader } from "fumadocs-core/source/client";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import {
    DocsBody,
    DocsDescription,
    DocsPage,
    DocsTitle,
    MarkdownCopyButton,
    ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import { Suspense, use } from "react";

import { useMDXComponents } from "@/components/mdx";
import { docsClient } from "@/lib/collections";
import { baseOptions } from "@/lib/layout.shared";
import { gitConfig } from "@/lib/shared";

export const DocsPageView = ({
    path,
    markdownUrl,
    title,
    description,
}: {
    path: string;
    markdownUrl: string;
    title: string;
    description?: string;
}) => {
    const page = docsClient.getPage(path);

    if (!page) {
        throw new Error(`unknown page: ${path}`);
    }

    const { toc } = use(page.load());
    const Body = page.body;

    return (
        <DocsPage toc={toc}>
            <DocsTitle>{title}</DocsTitle>
            <DocsDescription>{description}</DocsDescription>
            <div className="-mt-4 flex flex-row items-center gap-2 border-b pb-6">
                <MarkdownCopyButton markdownUrl={markdownUrl} />
                <ViewOptionsPopover
                    markdownUrl={markdownUrl}
                    githubUrl={`https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/content/docs/${encodeURI(path)}`}
                />
            </div>
            <DocsBody>
                <Body components={useMDXComponents()} />
            </DocsBody>
        </DocsPage>
    );
};

interface DocsRouteData {
    readonly description?: string;
    readonly markdownUrl: string;
    readonly pageTree: Parameters<typeof DocsLayout>[0]["tree"];
    readonly path: string;
    readonly title: string;
}

export const DocsRouteView = ({ data }: { readonly data: DocsRouteData }) => {
    const { pageTree } = useFumadocsLoader(data);

    return (
        <DocsLayout {...baseOptions()} tree={pageTree}>
            <Suspense>
                <DocsPageView
                    path={data.path}
                    markdownUrl={data.markdownUrl}
                    title={data.title}
                    description={data.description}
                />
            </Suspense>
        </DocsLayout>
    );
};
