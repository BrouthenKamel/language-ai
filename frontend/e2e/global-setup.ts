import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export default function globalSetup() {
  resetUser();
}

export function resetUser() {
  execFileSync("docker", ["compose", "exec", "-T", "api", "python", "-m", "app.cli", "reset-user"], {
    cwd: path.resolve(here, "../.."),
    stdio: "inherit",
  });
}
