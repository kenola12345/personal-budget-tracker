import Alert from "@mui/material/Alert";

/** Inline error. Alert has role="alert", so screen readers announce it immediately. */
export function ErrorMessage({ message }: { message: string }) {
  return (
    <Alert
      severity="error"
      variant="outlined"
      sx={{ py: 0, borderRadius: "10px", borderColor: "#ecc9c2", bgcolor: "#fbf3f1" }}
    >
      {message}
    </Alert>
  );
}
