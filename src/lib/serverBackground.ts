import { after } from "next/server";

export function runPostResponseTask(task: () => Promise<unknown>): void {
  const execute = async () => {
    try {
      await task();
    } catch {
      // Non-critical post-response work must never crash caller or handler
    }
  };

  try {
    after(execute);
  } catch {
    void execute();
  }
}
