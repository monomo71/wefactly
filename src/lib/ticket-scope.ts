import { canManageOrganization } from "@/lib/roles";

/** Welke tickets iemand binnen het bedrijf mag zien. */
export const scopeOf = (organization: { id: string; role: string }, userId: string) => ({ organizationId: organization.id, userId: canManageOrganization(organization.role) ? null : userId });
