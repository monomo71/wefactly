"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { acceptInvitation } from "@/lib/organization-actions";

export function AcceptButton({ invitationId }: { invitationId: string }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-3">
      <Button
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await acceptInvitation(invitationId);
            setError(result?.ok === false ? result.message : undefined);
          })
        }
      >
        {pending ? "Bezig..." : "Uitnodiging accepteren"}
      </Button>
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
