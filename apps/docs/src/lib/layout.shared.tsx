import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";

import { appName, gitConfig, withBase } from "./shared";

export const baseOptions = () =>
    ({
        nav: {
            title: appName,
            url: withBase("/"),
        },
        githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
        links: [
            {
                type: "main",
                text: "Skills",
                url: withBase("/docs/skills"),
                active: "nested-url",
            },
        ],
    }) satisfies BaseLayoutProps;
