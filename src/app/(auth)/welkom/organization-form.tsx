"use client";

import { useState, useTransition } from "react";

import { TextField } from "@/components/template/form";
import { Button } from "@/components/ui/button";
import { createOrganization } from "@/lib/organization-actions";

export function OrganizationForm() {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("name"));
        startTransition(async () => {
          const result = await createOrganization(name);
          setError(result?.ok === false ? result.message : undefined);
        });
      }}
    >
      <TextField name="name" label="Bedrijfsnaam" autoComplete="organization" required error={error} />
      <Button type="submit" disabled={pending}>{pending ? "Bezig..." : "Beginnen"}</Button>
    </form>
  );
}
