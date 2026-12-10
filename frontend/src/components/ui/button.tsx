import MuiButton, { type ButtonProps as MuiButtonProps } from "@mui/material/Button";

type Variant = "primary" | "secondary" | "danger";

const MAPPING: Record<Variant, Pick<MuiButtonProps, "variant" | "color">> = {
  primary: { variant: "contained", color: "primary" },
  secondary: { variant: "outlined", color: "inherit" },
  danger: { variant: "text", color: "error" },
};

type ButtonProps = Omit<MuiButtonProps, "variant" | "color" | "sx"> & { variant?: Variant };

/** Base button (MUI). `type` defaults to "button" so it never submits a form by accident. */
export function Button({ variant = "primary", type = "button", ...props }: ButtonProps) {
  return (
    <MuiButton
      type={type}
      {...MAPPING[variant]}
      sx={variant === "secondary" ? { borderColor: "divider" } : undefined}
      {...props}
    />
  );
}
