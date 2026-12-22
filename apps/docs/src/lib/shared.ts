import { createGetUrl } from "fumadocs-core/source";

export const appName = "cffn";

/** `import.meta.env.BASE_URL` without a trailing slash, e.g. `""` or `"/cffn"`. */
export const basePath = import.meta.env.BASE_URL.replace(/\/$/u, "");

/** Prefix a root-relative URL with the Astro `base`, leaving external URLs and already-prefixed paths alone. */
export const withBase = (url: string) => {
    if (!url.startsWith("/") || url.startsWith("//")) {
        return url;
    }

    if (basePath && (url === basePath || url.startsWith(`${basePath}/`))) {
        return url;
    }

    return `${basePath}${url}`;
};

export const docsRoute = withBase("/docs");
export const docsImageRoute = withBase("/og/docs");

export const gitConfig = {
    user: "RayhanHamada",
    repo: "cffn",
    branch: "main",
};

const getImageUrl = createGetUrl(docsImageRoute);

export const getPageImageUrl = (page: { slugs: string[]; locale?: string }) => {
    const segments = [...page.slugs, "image.webp"];

    return { segments, url: getImageUrl(segments, page.locale) };
};
