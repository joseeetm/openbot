import { type CentralAuthUser, SIGNED_OUT_CHANNEL_MEMBER_ID } from "@openbot/contracts/ipc";

export function guestWorkspaceAccount(): CentralAuthUser {
  return { id: SIGNED_OUT_CHANNEL_MEMBER_ID, email: "", name: null, avatarUrl: null };
}

export function workspaceAccount(signedIn: CentralAuthUser | null, guestMode: boolean): CentralAuthUser | null {
  if (signedIn) return signedIn;
  return guestMode ? guestWorkspaceAccount() : null;
}
