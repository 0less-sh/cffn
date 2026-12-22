import { Step, Steps } from "fumadocs-ui/components/steps";
import * as TabsComponents from "fumadocs-ui/components/tabs";
import { DocsBody } from "fumadocs-ui/layouts/docs/page";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";
import type { ComponentProps } from "react";

import { withBase } from "@/lib/shared";

const Anchor = ({ href, children, ...props }: ComponentProps<"a">) => {
    const external =
        href !== undefined && (href.startsWith("//") || /^\w+:/u.test(href));

    return (
        <a
            href={href === undefined ? href : withBase(href)}
            {...(external
                ? { rel: "noreferrer noopener", target: "_blank" }
                : {})}
            {...props}
        >
            {children}
        </a>
    );
};

const Card = ({
    href,
    ...props
}: ComponentProps<typeof defaultMdxComponents.Card>) => (
    <defaultMdxComponents.Card
        href={href === undefined ? href : withBase(href)}
        {...props}
    />
);

export function getMDXComponents(components?: MDXComponents) {
    return {
        ...defaultMdxComponents,
        ...TabsComponents,
        a: Anchor,
        Card,
        Step,
        Steps,
        ...components,
    } satisfies MDXComponents;
}

export default getMDXComponents({ wrapper: DocsBody });
