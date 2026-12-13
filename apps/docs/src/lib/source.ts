import { llms, loader } from "fumadocs-core/source";

import { docs } from "./collections";
import { docsRoute } from "./shared";

export const source = loader({
    source: docs.toFumadocsSource(),
    baseUrl: docsRoute,
});

export const docsLlms = llms(source, {
    renderPage: async (page) => {
        const entry = docs.getPage(page.path);

        const text =
            entry === undefined ? "" : await entry.getText("processed");

        return `# ${page.data.title} (${page.url})

${text}`;
    },
});
