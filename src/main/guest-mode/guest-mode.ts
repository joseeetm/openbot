export const GUEST_MODE_ENV = "OPENBOT_GUEST_MODE";

export function readGuestMode(env: NodeJS.ProcessEnv): boolean {
  return env[GUEST_MODE_ENV] === "1";
}

export function desktopGuestMode(env: NodeJS.ProcessEnv, headless: boolean): boolean {
  return !headless && readGuestMode(env);
}
