import { HomeLayout } from "fumadocs-ui/layouts/home";
import { DefaultNotFound } from "fumadocs-ui/layouts/home/not-found";

import { Provider } from "@/components/provider";
import type { ProviderProps } from "@/components/provider";
import { baseOptions } from "@/lib/layout.shared";

export const Home = ({ children, ...props }: ProviderProps) => (
    <Provider {...props}>
        <HomeLayout {...baseOptions()}>{children}</HomeLayout>
    </Provider>
);

export const NotFound = (props: ProviderProps) => (
    <Home {...props}>
        <DefaultNotFound />
    </Home>
);
