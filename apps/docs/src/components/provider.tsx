import { navigate } from "astro:transitions/client";
import { RootProvider } from "fumadocs-ui/provider/astro";
import type { ComponentProps, ReactNode } from "react";

import SearchDialog from "@/components/search";
import { withBase } from "@/lib/shared";

export interface ProviderProps {
    /** `Astro.url.pathname` */
    pathname: string;
    /** `Astro.params` */
    params: Record<string, string | undefined>;
    children?: ReactNode;
}

type LinkProps = ComponentProps<"a"> & {
    readonly prefetch?: boolean;
};

const Link = ({ href, prefetch: _prefetch, children, ...props }: LinkProps) => (
    <a href={href === undefined ? href : withBase(href)} {...props}>
        {children}
    </a>
);

const navigateWithBase = (url: string) => {
    void navigate(withBase(url));
};

export function Provider({ pathname, params, children }: ProviderProps) {
    return (
        <RootProvider
            pathname={pathname}
            params={params}
            navigate={navigateWithBase}
            components={{ Link }}
            search={{ SearchDialog }}
        >
            {children}
        </RootProvider>
    );
}
