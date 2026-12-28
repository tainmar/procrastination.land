import { type ComponentProps, type ReactNode, useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, messageOf } from "@/lib/api";

type FieldProps = {
  name: string;
  label: string;
  hint?: ReactNode;
  /** The error of the form's last submission. The field shows its own part of it. */
  error?: unknown;
};

function useField({ name, hint, error }: FieldProps) {
  const id = useId();
  const messages = error instanceof ApiError ? error.fields[name] : undefined;
  return {
    messages,
    noteId: `${id}-note`,
    props: {
      id,
      name,
      "aria-invalid": messages ? true : undefined,
      "aria-describedby": messages || hint ? `${id}-note` : undefined,
    },
  };
}

function Frame({
  field,
  label,
  hint,
  children,
}: {
  field: ReturnType<typeof useField>;
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={field.props.id}>{label}</Label>
      {children}
      {field.messages ? (
        <p id={field.noteId} role="alert" className="text-sm font-bold text-destructive">
          {field.messages.join(" ")}
        </p>
      ) : (
        hint && (
          <p id={field.noteId} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function TextField({ label, hint, error, ...input }: FieldProps & ComponentProps<"input">) {
  const field = useField({ name: input.name, label, hint, error });
  return (
    <Frame field={field} label={label} hint={hint}>
      <Input {...input} {...field.props} />
    </Frame>
  );
}

export function TextAreaField({ label, hint, error, ...input }: FieldProps & ComponentProps<"textarea">) {
  const field = useField({ name: input.name, label, hint, error });
  return (
    <Frame field={field} label={label} hint={hint}>
      <Textarea {...input} {...field.props} />
    </Frame>
  );
}

export function SelectField({
  label,
  hint,
  error,
  ...input
}: FieldProps & Omit<ComponentProps<"select">, "size">) {
  const field = useField({ name: input.name, label, hint, error });
  return (
    <Frame field={field} label={label} hint={hint}>
      <NativeSelect {...input} {...field.props} />
    </Frame>
  );
}

/** What is wrong with the form as a whole. Fields speak for themselves. */
export function FormError({ error }: { error: unknown }) {
  if (!error || (error instanceof ApiError && Object.keys(error.fields).length > 0)) {
    return null;
  }
  return (
    <p role="alert" className="border-[3px] border-destructive p-3 font-bold text-destructive">
      {messageOf(error)}
    </p>
  );
}
