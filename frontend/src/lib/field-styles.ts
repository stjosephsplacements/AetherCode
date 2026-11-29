// A plain module: a server page reading this from a "use client" file would get a reference, not the classes.

// Fields take the modal's own size and focus ring, whatever form is placed inside. Redesigned page forms share it.
export const fieldStyles = [
  "[&_input:not([type=number]):not([type=checkbox]):not([type=radio]):not([type=file])]:h-9",
  "[&_input:not([type=checkbox]):not([type=radio])]:rounded-[8px] [&_input:not([type=checkbox]):not([type=radio])]:bg-canvas [&_input:not([type=checkbox]):not([type=radio])]:shadow-none",
  "[&_textarea]:rounded-[8px] [&_textarea]:bg-canvas [&_textarea]:shadow-none",
  "[&_button[role=combobox]]:h-9 [&_button[role=combobox]]:rounded-[8px] [&_button[role=combobox]]:bg-canvas",
  "[&_input:focus]:border-ink-subtle [&_input:focus]:ring-2 [&_input:focus]:ring-ink/15",
  "[&_textarea:focus]:border-ink-subtle [&_textarea:focus]:ring-2 [&_textarea:focus]:ring-ink/15",
].join(" ");
