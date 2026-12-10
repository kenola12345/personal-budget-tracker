import { MobileDatePicker } from "@mui/x-date-pickers/MobileDatePicker";
import dayjs from "dayjs";
import { useState } from "react";

type Props = {
  id: string;
  label: string;
  /** "date" = YYYY-MM-DD, "month" = YYYY-MM (year then month picking). */
  mode?: "date" | "month";
  /** Form field name: a hidden input carries the value so FormData keeps working. */
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  error?: string | undefined;
};

/** A field that opens MUI's calendar in a modal. Works controlled (value) or uncontrolled (defaultValue). */
export function DateField({
  id,
  label,
  mode = "date",
  name,
  value,
  defaultValue = "",
  onChange,
  error,
}: Props) {
  const [inner, setInner] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const current = value ?? inner;
  const format = mode === "month" ? "YYYY-MM" : "YYYY-MM-DD";
  const parsed = current ? dayjs(current, format) : null;

  return (
    <>
      <MobileDatePicker
        label={label}
        open={open}
        onOpen={() => {
          setOpen(true);
        }}
        onClose={() => {
          setOpen(false);
        }}
        value={parsed?.isValid() ? parsed : null}
        views={mode === "month" ? ["year", "month"] : ["year", "month", "day"]}
        openTo={mode === "month" ? "month" : "day"}
        format={format}
        onChange={(next) => {
          const text = next?.isValid() ? next.format(format) : "";
          setInner(text);
          onChange?.(text);
        }}
        slotProps={{
          textField: {
            id,
            size: "small",
            fullWidth: true,
            error: error !== undefined,
            helperText: error,
            // Tapping anywhere on the field opens the calendar modal, not just the small icon.
            onClick: () => {
              setOpen(true);
            },
            slotProps: { inputLabel: { shrink: true } },
          },
          actionBar: { actions: ["clear", "cancel", "accept"] },
        }}
      />
      {name && <input type="hidden" name={name} value={current} />}
    </>
  );
}
