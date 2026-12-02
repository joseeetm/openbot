import assert from "node:assert/strict";
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, copyFileSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join, resolve } from "node:path";
import { type AppTextKey, TRANSLATED_LOCALES, translateFor } from "@openbot/i18n";
import { createOpenBotLogger } from "@openbot/logging";
import { developmentUserDataName } from "../src/main/development-profile";
import { GUEST_MODE_ENV } from "../src/main/guest-mode/guest-mode";
import { resolveDevelopmentAppDataRoot } from "./development-state-paths";

const NAME = "guest-mode-smoke";
const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", NAME);
const POLL_MS = 500;
const SCREEN_TIMEOUT_MS = 3 * 60_000;
const logger = createOpenBotLogger(NAME);

const instanceId = `wt-${createHash("sha256").update(`openbot:${NAME}:${ROOT}`).digest("hex")}`;
const profile = join(resolveDevelopmentAppDataRoot(), developmentUserDataName("app", instanceId));

interface AccountServiceRequest {
  run: string;
  method: string;
  path: string;
}

interface RunReport {
  run: string;
  guestMode: boolean;
  screen: string;
  signInErrors: string[];
  accountServiceRequests: AccountServiceRequest[];
  screenshot: string;
}

const requests: AccountServiceRequest[] = [];
let currentRun = "";

function startAccountService(): Promise<{ server: Server; url: string }> {
  const server = createServer((request, response) => {
    requests.push({ run: currentRun, method: request.method ?? "", path: request.url ?? "" });
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: "ok" }));
  });
  return new Promise((done, fail) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") {
        fail(new Error("The account service stand-in has no TCP port."));
        return;
      }
      done({ server, url: `http://127.0.0.1:${address.port}` });
    });
  });
}

function startStack(run: string, guestMode: boolean, accountServiceUrl: string): ChildProcess {
  const logFile = openSync(join(OUT, `${run}.log`), "w");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    OPENBOT_DEV_INSTANCE_ID: instanceId,
    OPENBOT_AUTH_API_URL: accountServiceUrl,
    OPENBOT_MOBILE_AUTH_API_URL: accountServiceUrl,
    OPENBOT_DEV_REMOTE_ROLE: "none",
  };
  delete env.ELECTRON_RUN_AS_NODE;
  if (guestMode) env[GUEST_MODE_ENV] = "1";
  else delete env[GUEST_MODE_ENV];
  const child = spawn("bun", ["scripts/dev-services.ts", "app"], {
    cwd: ROOT,
    env,
    stdio: ["ignore", logFile, logFile],
  });
  child.once("exit", () => closeSync(logFile));
  return child;
}

function stopStack(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  const exited = new Promise<void>((done) => child.once("exit", () => done()));
  child.kill("SIGTERM");
  return exited;
}

const ACCOUNT_ONLY_CHANNEL = /handler for '(hosted-servers|auth):/;
const SESSION_PATH = /^\/(health\/live|v1\/me|v1\/auth\/)/;

function signInErrors(run: string): string[] {
  return readFileSync(join(OUT, `${run}.log`), "utf8")
    .split("\n")
    .filter((line) => line.includes("Error occurred in handler for") && line.includes("http/401/unauthorized"))
    .filter((line) => !ACCOUNT_ONLY_CHANNEL.test(line));
}

function sessionRequests(report: RunReport): AccountServiceRequest[] {
  return report.accountServiceRequests.filter((request) => SESSION_PATH.test(request.path));
}

function automation(args: string[]): string {
  return execFileSync("bun", ["run", "--silent", "dev:automation", ...args, `--instance=${instanceId}`], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined },
  });
}

function mainWindowSnapshot(): string | null {
  try {
    if (!/localhost:\d+/.test(automation(["pages"]))) return null;
    return automation(["snapshot", "--page=localhost"]);
  } catch {
    return null;
  }
}

function shows(snapshot: string, key: AppTextKey): boolean {
  return TRANSLATED_LOCALES.some((locale) => snapshot.includes(translateFor(locale)(key)));
}

async function waitForScreen(
  what: string,
  child: ChildProcess,
  run: string,
  screens: Record<string, AppTextKey>,
): Promise<{ screen: string; snapshot: string }> {
  const deadline = Date.now() + SCREEN_TIMEOUT_MS;
  for (;;) {
    if (child.exitCode !== null) {
      throw new Error(`The dev stack of ${run} exited with code ${child.exitCode}. See ${join(OUT, `${run}.log`)}.`);
    }
    const snapshot = mainWindowSnapshot();
    if (snapshot) {
      const found = Object.entries(screens).find(([, key]) => shows(snapshot, key));
      if (found) return { screen: found[0], snapshot };
    }
    if (Date.now() > deadline) throw new Error(`Timed out: ${what}.`);
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
}

function capture(run: string): string {
  const name = `${run}.png`;
  const captured = join(ROOT, ".openbot-build", "dev-automation", `${NAME}-${name}`);
  automation(["screenshot", "--page=localhost", `--out=${captured}`]);
  const screenshot = join(OUT, name);
  copyFileSync(captured, screenshot);
  return screenshot;
}

async function runApp(
  run: string,
  guestMode: boolean,
  accountServiceUrl: string,
  screens: Record<string, AppTextKey>,
): Promise<{ report: RunReport; snapshot: string }> {
  currentRun = run;
  const child = startStack(run, guestMode, accountServiceUrl);
  try {
    const { screen } = await waitForScreen(`${run} shows its first screen`, child, run, screens);
    const screenshot = capture(run);
    const snapshot = mainWindowSnapshot() ?? "";
    const accountServiceRequests = requests.filter((request) => request.run === run);
    return {
      report: { run, guestMode, screen, signInErrors: signInErrors(run), accountServiceRequests, screenshot },
      snapshot,
    };
  } finally {
    await stopStack(child);
  }
}

function assertGuestWorkspace(report: RunReport, snapshot: string): void {
  assert.ok(
    report.screen === "workspace" || report.screen === "firstRun",
    `${report.run}: guest mode opens the workspace or the first-run flow, not ${report.screen}`,
  );
  assert.deepEqual(report.signInErrors, [], `${report.run}: no local request needs an account session`);
  assert.ok(
    !shows(snapshot, "server.connection.conversationFailed"),
    `${report.run}: the agent conversation loads with no session`,
  );
}

mkdirSync(OUT, { recursive: true });
rmSync(profile, { recursive: true, force: true });
const runs: RunReport[] = [];
let passed = false;
let error: string | null = null;
const accountService = await startAccountService();
try {
  const guestScreens = {
    workspace: "conversation.view.label",
    firstRun: "onboarding.choice.title",
    signIn: "account.login.sendCode",
    language: "account.language.title",
  } satisfies Record<string, AppTextKey>;

  const fresh = await runApp("guest-fresh-profile", true, accountService.url, guestScreens);
  runs.push(fresh.report);
  assertGuestWorkspace(fresh.report, fresh.snapshot);
  assert.deepEqual(sessionRequests(fresh.report), [], "guest mode sends no session request to the account service");

  const restart = await runApp("guest-restart", true, accountService.url, guestScreens);
  runs.push(restart.report);
  assertGuestWorkspace(restart.report, restart.snapshot);
  assert.deepEqual(sessionRequests(restart.report), [], "the restart sends no session request to the account service");

  const withoutFlag = await runApp("without-flag", false, accountService.url, {
    signIn: "account.login.sendCode",
    language: "account.language.title",
    firstRun: "onboarding.choice.title",
    workspace: "conversation.view.label",
  });
  runs.push(withoutFlag.report);
  assert.ok(
    withoutFlag.report.screen === "signIn" || withoutFlag.report.screen === "language",
    "without the flag the app asks for an account first",
  );
  assert.ok(
    withoutFlag.report.accountServiceRequests.some((request) => request.path.startsWith("/health/live")),
    "without the flag the app checks the account service as before",
  );
  passed = true;
} catch (cause) {
  error = cause instanceof Error ? cause.message : String(cause);
} finally {
  accountService.server.closeAllConnections();
  accountService.server.close();
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ passed, instanceId, profile, runs, error }, null, 2)}\n`);
  logger.info(`${passed ? "PASS" : "FAIL"}: report in ${join(OUT, "report.json")}`);
  if (!passed) {
    logger.error(error ?? "unknown failure");
    process.exitCode = 1;
  }
}
