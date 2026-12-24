import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { env } from "./environment.js";

const root = path.resolve(process.cwd(), env.STORAGE_DIR);

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

/** Local-disk attachment storage. Keys are namespaced per organization. */
export const storage = {
  root,
  async save(organizationId, filename, buffer) {
    const safeName = path.basename(filename).replace(/[^\w.\-]+/g, "_").slice(0, 120) || "file";
    const key = `${organizationId}/${randomUUID()}-${safeName}`;
    const target = path.join(root, key);
    await ensureDir(path.dirname(target));
    await fs.writeFile(target, buffer);
    return key;
  },
  async read(organizationId, key) {
    if (!key.startsWith(`${organizationId}/`)) throw new Error("Storage key does not belong to organization");
    const target = path.resolve(root, key);
    if (!target.startsWith(root + path.sep)) throw new Error("Invalid storage key");
    return fs.readFile(target);
  },
  async remove(organizationId, key) {
    if (!key.startsWith(`${organizationId}/`)) return;
    await fs.rm(path.join(root, key), { force: true });
  },
};
