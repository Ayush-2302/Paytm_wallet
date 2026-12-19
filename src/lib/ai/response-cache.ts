import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

/** Cache validated provider responses using the full prompt, model and schema. */
export async function cachedAiResponse<T>(
  provider: string,
  model: string,
  prompt: string,
  schema: z.ZodType<T>,
  generate: () => Promise<T>,
): Promise<{ data: T; cached: boolean }> {
  const directory =
    process.env.AI_CACHE_DIR?.trim() ||
    (process.env.NODE_ENV === "test"
      ? undefined
      : join(process.cwd(), ".ai-cache"));
  if (!directory) return { data: await generate(), cached: false };

  const key = createHash("sha256")
    .update(
      JSON.stringify([1, provider, model, prompt, z.toJSONSchema(schema)]),
    )
    .digest("hex");
  const file = join(directory, `${key}.json`);

  try {
    const saved = schema.safeParse(JSON.parse(await readFile(file, "utf8")));
    if (saved.success) return { data: saved.data, cached: true };
  } catch {
    // Missing, unreadable or corrupt cache entries are regenerated.
  }

  const data = await generate();
  const temporaryFile = `${file}.${randomUUID()}.tmp`;
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(temporaryFile, JSON.stringify(data), {
      encoding: "utf8",
      mode: 0o600,
    });
    await rename(temporaryFile, file);
  } catch {
    // A read-only filesystem or cache write failure must not fail an AI request.
    await unlink(temporaryFile).catch(() => undefined);
  }
  return { data, cached: false };
}
