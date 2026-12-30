import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { avatarUrl, initialsOf } from "@/lib/avatar";

/** Profielfoto, of de initialen als die er niet is. De naam staat er altijd naast of in het label van de knop. */
export function UserAvatar({ name, avatarId }: { name: string; avatarId: string | null }) {
  return (
    <Avatar aria-hidden className="size-8 rounded-none after:rounded-none">
      {avatarId && <AvatarImage src={avatarUrl(avatarId)} alt="" className="rounded-none" />}
      <AvatarFallback className="rounded-none bg-secondary text-xs font-bold text-foreground">{initialsOf(name)}</AvatarFallback>
    </Avatar>
  );
}
