import { StatusPill } from "@/components/template/status-pill";
import { cn } from "@/lib/utils";

export type ConversationMessage = { id: string; isOwn: boolean; isInternal: boolean; name: string; body: string; imageId: string | null; createdLabel: string };

/** Berichten onder elkaar, het oudste bovenaan. Eigen berichten hebben een achtergrond. */
export function Conversation({ messages }: { messages: ConversationMessage[] }) {
  return (
    <ol className="flex flex-col gap-4 sm:col-span-2">
      {messages.map((item) => (
        <li key={item.id} className={cn("flex flex-col gap-3 border p-4 text-sm", item.isOwn && !item.isInternal && "bg-muted", item.isInternal && "border-dashed")}>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="flex items-center gap-3 font-medium">
              {item.name}
              {item.isInternal && <StatusPill tone="amber">Notitie</StatusPill>}
            </span>
            <span className="text-xs text-muted-foreground">{item.createdLabel}</span>
          </div>
          <p className="wrap-anywhere whitespace-pre-line">{item.body}</p>
          {item.imageId && (
            <a href={`/api/tickets/${item.imageId}`} target="_blank" rel="noreferrer" className="w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element -- de verhouding is vooraf niet bekend */}
              <img src={`/api/tickets/${item.imageId}`} alt={`Schermafbeelding van ${item.name}, openen op ware grootte`} className="max-h-64 max-w-full border object-contain" />
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}
