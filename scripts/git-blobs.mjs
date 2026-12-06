// Git blob ids for working-tree files, computed the way `git add` stores them.
// `git hash-object` applies the repository's .gitattributes and core.autocrlf, so a CRLF
// checkout (Windows with core.autocrlf=true, or a file a nested .gitattributes forces to CRLF)
// still yields the id of the committed LF blob. Hashing raw working-tree bytes does not.
import { execFileSync } from "node:child_process";

export function gitBlobShas(root, paths) {
  if (paths.length === 0) return [];
  for (const path of paths) {
    if (path.includes("\n") || path.includes("\0")) throw new Error("unsupported path: " + JSON.stringify(path));
  }
  const output = execFileSync("git", ["-C", root, "hash-object", "--stdin-paths"], {
    input: paths.join("\n") + "\n",
    encoding: "utf8",
    maxBuffer: 1 << 26,
    stdio: ["pipe", "pipe", "pipe"],
  });
  const shas = output.split("\n").filter(Boolean);
  if (shas.length !== paths.length || !shas.every(sha => /^[0-9a-f]{40}$/.test(sha)))
    throw new Error("git hash-object returned " + shas.length + " ids for " + paths.length + " paths");
  return shas;
}
