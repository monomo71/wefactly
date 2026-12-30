export function avatarUrl(avatarId: string | null | undefined) {
  return avatarId ? `/api/avatars/${avatarId}` : undefined;
}

export function initialsOf(name: string) {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
}
