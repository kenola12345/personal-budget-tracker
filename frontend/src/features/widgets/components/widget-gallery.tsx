import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { WIDGET_SIZES, WIDGET_TYPES, type WidgetSize, type WidgetType } from "@template/shared";

import type { WidgetDefinition } from "../types/widget-definition";

type Props = {
  definitions: Record<WidgetType, WidgetDefinition>;
  onAdd: (type: WidgetType, size: WidgetSize) => void;
  onClose: () => void;
};

const SIZE_NAME: Record<WidgetSize, string> = { small: "Small", medium: "Medium", large: "Large" };

/** "+" opens this: every widget, tinted like the real one, with a live preview and a button per size. */
export function WidgetGallery({ definitions, onAdd, onClose }: Props) {
  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      scroll="paper"
      aria-labelledby="gallery-title"
    >
      <DialogTitle id="gallery-title">Add a widget</DialogTitle>
      <DialogContent dividers sx={{ borderColor: "divider" }}>
        <Stack component="ul" spacing={2} sx={{ listStyle: "none", m: 0, p: 0 }}>
          {WIDGET_TYPES.map((type) => {
            const def = definitions[type];
            return (
              <li key={type} data-tint={def.tint} className="bubble flex flex-col gap-2 p-4">
                <div>
                  <Typography sx={{ fontWeight: 700 }}>{def.title}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {def.description}
                  </Typography>
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none h-28 overflow-hidden rounded-2xl bg-white/60 p-3"
                >
                  {def.render({ size: def.defaultSize, settings: {} })}
                </div>
                <Stack direction="row" spacing={1}>
                  {WIDGET_SIZES.filter((s) => def.sizes.includes(s)).map((size) => (
                    <Button
                      key={size}
                      size="small"
                      variant="outlined"
                      aria-label={`Add ${def.title} (${SIZE_NAME[size]})`}
                      onClick={() => {
                        onAdd(type, size);
                      }}
                    >
                      + {SIZE_NAME[size]}
                    </Button>
                  ))}
                </Stack>
              </li>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
