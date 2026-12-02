import type { SettingsTab } from "../settings/settings-tabs";

export const GUEST_HIDDEN_SETTINGS_TABS: ReadonlySet<SettingsTab> = new Set([
  "profile",
  "billing",
  "referral",
  "mobile-connect",
]);

export function guestSafeSettingsTab(tab: SettingsTab, guestMode: boolean): SettingsTab {
  return guestMode && GUEST_HIDDEN_SETTINGS_TABS.has(tab) ? "general" : tab;
}
