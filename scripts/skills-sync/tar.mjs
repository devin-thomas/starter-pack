// A reader for the distribution artifact: a gzip-compressed ustar archive of regular files.
// It reads the archive in memory, so extraction does not depend on the platform's tar, and
// it refuses anything that could write outside the folder it is given.
import { gunzipSync } from "node:zlib";

const BLOCK = 512;

function text(header, start, length) {
  return header.subarray(start, start + length).toString("utf8").replace(/\0[\s\S]*$/, "");
}

/** True for a relative, forward-slash path with no empty, `.` or `..` segment and no reserved character. */
export function isSafeArchivePath(path) {
  if (!path || path.startsWith("/") || path.includes("\\") || /^[a-zA-Z]:/.test(path)) return false;
  return path.split("/").every((part) => part !== "" && part !== "." && part !== ".." && !/[<>:"|?*\x00-\x1f]/.test(part));
}

/**
 * Read a .tgz written by the skills release command.
 * Returns Map<path, { bytes: Buffer, mode: "100644" | "100755" }>.
 */
export function readTarGz(archive) {
  let tar;
  try {
    tar = gunzipSync(archive);
  } catch (error) {
    throw new Error(`The distribution artifact is not a gzip file: ${error.message}`);
  }
  const entries = new Map();
  for (let offset = 0; offset + BLOCK <= tar.length;) {
    const header = tar.subarray(offset, offset + BLOCK);
    if (header.every((byte) => byte === 0)) break;
    let sum = 0;
    for (let index = 0; index < BLOCK; index++) sum += index >= 148 && index < 156 ? 32 : header[index];
    const stored = Number.parseInt(text(header, 148, 8).trim(), 8);
    if (sum !== stored) throw new Error(`The distribution artifact has a damaged archive header at byte ${offset}`);
    if (text(header, 257, 5) !== "ustar") throw new Error(`The distribution artifact is not a ustar archive (byte ${offset})`);
    const name = text(header, 0, 100);
    const prefix = text(header, 345, 155);
    const path = prefix ? `${prefix}/${name}` : name;
    const type = text(header, 156, 1) || "0";
    if (type !== "0") throw new Error(`The distribution artifact holds an entry that is not a regular file: ${path}`);
    if (!isSafeArchivePath(path)) throw new Error(`The distribution artifact names an unsafe path: ${JSON.stringify(path)}`);
    if (entries.has(path)) throw new Error(`The distribution artifact lists ${path} twice`);
    const size = Number.parseInt(text(header, 124, 12).trim() || "0", 8);
    const mode = Number.parseInt(text(header, 100, 8).trim() || "0", 8);
    const start = offset + BLOCK;
    if (!Number.isInteger(size) || start + size > tar.length) throw new Error(`The distribution artifact is cut short inside ${path}`);
    entries.set(path, { bytes: Buffer.from(tar.subarray(start, start + size)), mode: mode & 0o111 ? "100755" : "100644" });
    offset = start + Math.ceil(size / BLOCK) * BLOCK;
  }
  return entries;
}
