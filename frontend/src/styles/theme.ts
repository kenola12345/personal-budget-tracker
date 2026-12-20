import { createTheme } from "@mui/material/styles";

/**
 * The MUI theme. These hex values mirror the `@theme` tokens in index.css (MUI needs real colour
 * values to compute hover/alpha shades), so change a brand colour in both places.
 */
const SANS =
  '"Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Hiragino Sans", sans-serif';

export const theme = createTheme({
  // The app is designed light-only ; never follow the OS dark mode.
  colorSchemes: { light: true, dark: false },
  palette: {
    primary: { main: "#27845c", light: "#3a9a72", dark: "#1f6b4a" },
    secondary: { main: "#3a9a72" },
    error: { main: "#b8412e" },
    warning: { main: "#a86a12" },
    success: { main: "#27845c" },
    text: { primary: "#17221d", secondary: "#6c756f" },
    background: { default: "#f8f9f7", paper: "#ffffff" },
    divider: "#e8ebe8",
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: SANS,
    button: { textTransform: "none", fontWeight: 500, letterSpacing: "-0.005em" },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { body: { backgroundColor: "#f8f9f7" } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, paddingInline: "1rem", minHeight: 40, transition: "all 120ms" },
        contained: { "&:active": { transform: "scale(0.98)" } },
        outlined: { borderColor: "#e8ebe8", "&:hover": { backgroundColor: "#f3f5f3" } },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 10 } } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          border: "1px solid #e8ebe8",
          boxShadow: "0 24px 60px rgb(23 34 29 / 0.14)",
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: "#ffffff",
          "& .MuiOutlinedInput-notchedOutline": { borderColor: "#e0e4e0" },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: "#c9cfc9" },
        },
      },
    },
  },
});
