export const organizationRoles = [
  { value: "owner", label: "Eigenaar" },
  { value: "admin", label: "Beheerder" },
  { value: "member", label: "Medewerker" },
];

export function roleLabel(role: string) {
  return organizationRoles.find((item) => item.value === role)?.label ?? role;
}

export function canManageOrganization(role: string) {
  return role === "owner" || role === "admin";
}
