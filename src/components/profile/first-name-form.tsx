"use client";

import { useActionState } from "react";
import { updateFirstNameAction } from "@/app/actions/auth";
import { Button, Field, Notice, Spinner, TextInput } from "@/components/ui";

export function FirstNameForm({
  defaultValue,
  next,
  submitLabel,
}: {
  defaultValue: string;
  next?: string;
  submitLabel: string;
}) {
  const [state, action, pending] = useActionState(updateFirstNameAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      {next !== undefined ? <input type="hidden" name="next" value={next} /> : null}
      <Field label="Prénom" htmlFor="firstName">
        <TextInput
          id="firstName"
          name="firstName"
          defaultValue={defaultValue}
          autoComplete="given-name"
          maxLength={40}
          required
        />
      </Field>
      {state && !state.ok ? <Notice>{state.message}</Notice> : null}
      {state?.ok ? <Notice tone="success">Prénom enregistré.</Notice> : null}
      <Button type="submit" size="lg" block disabled={pending}>
        {pending ? <Spinner /> : null}
        {submitLabel}
      </Button>
    </form>
  );
}
