/**
 * Call a Convex function through `bunx convex run` (uses the CLI's own
 * deployment credentials, so no admin key is needed). `prod` passes --prod.
 */
const ROOT = new URL("..", import.meta.url).pathname;

export async function convexRun<T>(fn: string, fnArgs: unknown, prod = false): Promise<T> {
  const cmd = ["bunx", "convex", "run", fn, JSON.stringify(fnArgs)];
  if (prod) cmd.push("--prod");
  const proc = Bun.spawn(cmd, { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) throw new Error(`convex run ${fn} failed (${code}):\n${err || out}`);
  const text = out.trim();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`convex run ${fn}: unexpected output:\n${text}\n${err}`);
  }
}

/** Run `fn` over `items` with at most `limit` in flight. */
export async function pool<T>(items: T[], limit: number, fn: (item: T, index: number) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i]!, i);
    }
  });
  await Promise.all(workers);
}
