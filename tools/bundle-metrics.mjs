import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const distDir = "apps/desktop/dist/desktop/browser";
const files = collectFiles(distDir).filter((file) => /\.(js|css)$/.test(file));
const indexHtml = readFileSync(join(distDir, "index.html"), "utf8");
const initialFileNames = new Set(
  [...indexHtml.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(
    (match) => match[1],
  ),
);
const metrics = files
  .map((file) => ({
    file,
    bytes: statSync(file).size,
    initial: initialFileNames.has(file.replace(`${distDir}/`, "")),
  }))
  .sort((a, b) => b.bytes - a.bytes);
const totalBytes = metrics.reduce((sum, metric) => sum + metric.bytes, 0);
const initialBytes = metrics
  .filter((metric) => metric.initial)
  .reduce((sum, metric) => sum + metric.bytes, 0);

console.log(
  JSON.stringify(
    {
      totalBytes,
      initialBytes,
      files: metrics,
    },
    null,
    2,
  ),
);

function collectFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    return entry.isDirectory() ? collectFiles(fullPath) : [fullPath];
  });
}
