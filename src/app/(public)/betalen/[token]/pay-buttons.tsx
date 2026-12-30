"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

import { pay } from "./actions";

type Choice = { value: "deposit" | "all"; label: string };

export function PayButtons({ token, choices }: { token: string; choices: Choice[] }) {
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      {message && <FieldError className="border border-destructive p-4">{message}</FieldError>}
      {choices.map((choice, index) => (
        <Button
          key={choice.value}
          variant={index === 0 ? "default" : "outline"}
          disabled={pending}
          onClick={() => startTransition(async () => setMessage((await pay(token, choice.value))?.message))}
        >
          {pending ? "Bezig..." : choice.label}
        </Button>
      ))}
    </div>
  );
}
