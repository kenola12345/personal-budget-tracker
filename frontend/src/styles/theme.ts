import { createTheme } from "@mui/material/styles";

/**
 * The MUI theme. These hex values mirror the `@theme` tokens in index.css (MUI needs real colour
 * values to compute hover/alpha shades), so change a brand colour in both places.
 */
export const theme = createTheme({
  // The app is designed light-only (pearl backdrop); never follow the OS dark mode.
  colorSchemes: { light: true, dark: false },
  palette: {
    primary: { main: "#4f46e5", light: "#6366f1", dark: "#4338ca" },
    secondary: { main: "#8b5cf6" },
    error: { main: "#dc2626" },
    warning: { main: "#f59e0b" },
    success: { main: "#16a34a" },
    text: { primary: "#0f172a", secondary: "#64748b" },
    background: { default: "#f8fafc", paper: "#ffffff" },
    divider: "#e2e8f0",
  },
  shape: { borderRadius: 16 },
  // rem, not px, so spacing scales with the viewport on PC (see the root font-size in index.css).
  spacing: (factor: number) => `${String(factor * 0.5)}rem`,
  typography: {
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    // The pearl gradient and bubbles come from index.css, so MUI must not paint over the body.
    MuiCssBaseline: { styleOverrides: { body: { backgroundColor: "#f8fafc" } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 999, paddingInline: "1.125rem" } },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: "1.75rem",
          background: "linear-gradient(145deg, #ffffff, #eef2ff)",
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderRadius: "1.75rem 0 0 1.75rem",
          background: "linear-gradient(160deg, #ffffff, #eef2ff)",
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: { root: { borderRadius: 999, backgroundColor: "rgb(255 255 255 / 0.8)" } },
    },
    MuiChip: {
      // Only the plain chips are frosted white; a selected (primary) chip keeps its colour.
      styleOverrides: {
        colorDefault: { backgroundColor: "rgb(255 255 255 / 0.85)" },
      },
    },
  },
});
