import type { FullResult, Reporter, Suite } from "@playwright/test/reporter";

export default class RequireTests implements Reporter {
  private suite!: Suite;

  onBegin(_config: unknown, suite: Suite) {
    this.suite = suite;
  }

  async onEnd(result: FullResult) {
    if (result.status !== "passed") return;
    const skipped = this.suite
      .allTests()
      .filter((test) => test.outcome() === "skipped");
    if (skipped.length === 0) return;
    for (const test of skipped) {
      console.error(
        `Unexpected skip: ${test.titlePath().filter(Boolean).join(" › ")}`,
      );
    }
    return { status: "failed" as const };
  }
}
