// Who may change what. Pure helpers, safe to use on the server and in the browser.
//
// Everyone signed in can see everything. A person may only use, edit or remove their own
// accounts, and only edit or delete entries paid from (or into) their own accounts.
// Admin mode (unlocked with the admin password) lifts every limit.

export type Me = { memberId: number; name: string; admin: boolean };

/** May this person use / change an account with this owner? */
export function mayUse(me: Me | null | undefined, ownerId: number | null | undefined) {
  if (!me) return true; // no access info (e.g. signed out pages): leave it to the server
  return me.admin || ownerId === me.memberId;
}

/** An entry belongs to the owner of the account it was paid from (or into, for income). */
export function entryOwner(t: { account?: { ownerId: number | null } | null; memberId: number }) {
  return t.account ? t.account.ownerId : t.memberId;
}

export const ADMIN_NOTE = "Only the owner can change this. Unlock admin mode to change anything.";
