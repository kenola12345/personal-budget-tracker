import TextField from "@mui/material/TextField";
import type { InputHTMLAttributes } from "react";

import { DateField } from "@/components/ui/date-field";

type FormFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  id: string;
  label: string;
  /** Validation message shown under the input. */
  error?: string | undefined;
};

/** Label + input + error (MUI TextField); it wires htmlFor, aria-invalid and aria-describedby itself. */
export function FormField({ id, label, error, ...inputProps }: FormFieldProps) {
  // Dates and months open MUI's calendar in a modal instead of the browser's picker.
  if (inputProps.type === "date" || inputProps.type === "month") {
    return (
      <DateField
        id={id}
        label={label}
        mode={inputProps.type === "month" ? "month" : "date"}
        {...(inputProps.name && { name: inputProps.name })}
        {...(typeof inputProps.defaultValue === "string" && {
          defaultValue: inputProps.defaultValue,
        })}
        error={error}
      />
    );
  }
  return (
    <TextField
      id={id}
      label={label}
      error={error !== undefined}
      helperText={error}
      size="small"
      fullWidth
      slotProps={{
        htmlInput: inputProps,
        inputLabel: {
          shrink: inputProps.type === "date" || inputProps.type === "month" ? true : undefined,
        },
        formHelperText: { role: "alert" },
      }}
    />
  );
}
