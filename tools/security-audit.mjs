import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const checks = [
  {
    name: "tauri invoke only in typed gateways",
    run() {
      const offenders = collectFiles("apps/desktop/src/app", ".ts").filter((file) => {
        const source = readFileSync(file, "utf8");
        return source.includes("@tauri-apps/api") && !file.includes("/core/tauri/");
      });
      return offenders;
    },
  },
  {
    name: "angular templates do not render raw html or svg",
    run() {
      return collectFiles("apps/desktop/src/app", ".html").filter((file) => {
        const source = readFileSync(file, "utf8").toLowerCase();
        return source.includes("[innerhtml]") || source.includes("<svg");
      });
    },
  },
  {
    name: "rust production paths avoid unwrap and expect",
    run() {
      return collectFiles("apps/desktop/src-tauri/src", ".rs").filter((file) => {
        const source = stripTestModules(readFileSync(file, "utf8"));
        return source.includes(".unwrap(") || source.includes(".expect(");
      });
    },
  },
  {
    name: "tauri capabilities stay minimal",
    run() {
      const source = readFileSync("apps/desktop/src-tauri/capabilities/default.json", "utf8");
      return source.includes("shell:") || source.includes("fs:")
        ? ["apps/desktop/src-tauri/capabilities/default.json"]
        : [];
    },
  },
];

let failed = false;
for (const check of checks) {
  const offenders = check.run();
  if (offenders.length > 0) {
    failed = true;
    console.error(`FAIL ${check.name}`);
    for (const offender of offenders) {
      console.error(`  ${offender}`);
    }
  } else {
    console.log(`OK ${check.name}`);
  }
}

if (failed) {
  process.exitCode = 1;
}

function collectFiles(directory, extension) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      return collectFiles(fullPath, extension);
    }
    return fullPath.endsWith(extension) ? [fullPath] : [];
  });
}

function stripTestModules(source) {
  return source.replace(/#\[cfg\(test\)\][\s\S]*$/g, "");
}
