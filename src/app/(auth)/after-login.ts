/** Waar iemand na inloggen heen gaat. Alleen een uitnodiging-id wordt geaccepteerd, nooit een vrij adres. */
export function afterLoginPath(invitationId?: string) {
  return invitationId ? `/uitnodiging/${encodeURIComponent(invitationId)}` : "/dashboard";
}

export function withInvitation(path: string, invitationId?: string) {
  return invitationId ? `${path}?uitnodiging=${encodeURIComponent(invitationId)}` : path;
}

export type AuthSearchParams = Promise<{ uitnodiging?: string | string[] }>;

export async function readInvitationId(searchParams: AuthSearchParams) {
  const { uitnodiging } = await searchParams;
  return typeof uitnodiging === "string" ? uitnodiging : undefined;
}
