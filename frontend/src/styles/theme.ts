import { createTheme } from "@mui/material/styles";

/**
 * The MUI theme. These hex values mirror the `@theme` tokens in index.css (MUI needs real colour
 * values to compute hover/alpha shades), so change a brand colour in both places.
 */
export const theme = createTheme({
  // The app is designed light-only ; never follow the OS dark mode.
  colorSchemes: { light: true, dark: false },
  palette: {
    primary: { main: "#7c3aed", light: "#8b5cf6", dark: "#6d28d9" },
    secondary: { main: "#8b5cf6" },
    error: { main: "#dc2626" },
    warning: { main: "#f59e0b" },
    success: { main: "#16a34a" },
    text: { primary: "#0f172a", secondary: "#64748b" },
    background: { default: "#f4f4f6", paper: "#ffffff" },
    divider: "#e6e6ec",
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { body: { backgroundColor: "#f4f4f6" } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 999, paddingInline: "1.125rem" } },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: "1.5rem" } } },
    MuiOutlinedInput: {
      styleOverrides: { root: { borderRadius: 12, backgroundColor: "#ffffff" } },
    },
  },
});
