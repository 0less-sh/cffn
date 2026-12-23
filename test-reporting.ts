import type { TestUserConfig } from "vite-plus";

const isGitHubActions = process.env.GITHUB_ACTIONS === "true";

export const testReporting: TestUserConfig = {
    outputFile: { junit: "test-report.junit.xml" },
};

if (isGitHubActions) {
    testReporting.reporters = ["default", "github-actions", "junit"];
}
