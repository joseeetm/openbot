import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Option, Schema } from "effect";

export const GUEST_MODE_ENV = "OPENBOT_GUEST_MODE";
const PackagedManifest = Schema.Struct({
  openbotGuestMode: Schema.optionalKey(Schema.Union([Schema.Boolean, Schema.String])),
});
const decodePackagedManifest = Schema.decodeUnknownOption(PackagedManifest);

let packagedGuestModeValue: boolean | undefined;

function readPackagedGuestMode(resourcesPath: string | undefined): boolean {
  if (!resourcesPath) return false;
  try {
    const manifest = decodePackagedManifest(
      JSON.parse(readFileSync(join(resourcesPath, "app.asar", "package.json"), "utf8")),
    );
    const value = Option.getOrUndefined(manifest)?.openbotGuestMode;
    return value === true || value === "true";
  } catch {
    return false;
  }
}

function packagedGuestMode(): boolean {
  packagedGuestModeValue ??= readPackagedGuestMode(process.resourcesPath);
  return packagedGuestModeValue;
}

export function readGuestMode(env: NodeJS.ProcessEnv): boolean {
  return env[GUEST_MODE_ENV] === "1" || packagedGuestMode();
}

export function desktopGuestMode(env: NodeJS.ProcessEnv, headless: boolean): boolean {
  return !headless && readGuestMode(env);
}
