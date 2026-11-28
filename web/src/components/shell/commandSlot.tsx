"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * Where the Search ⌘K command bar plugs into the shell (design/DECISIONS.md 6). The sidebar's Search button and ⌘K / Ctrl+K
 * call `open()`; the bar itself is built by the command lane in web/src/features/command/CommandBar.tsx.
 *
 * The shortcut opens it without any animation, and pressing it again while open closes it (a toggle, as in other bars).
 */
type CommandSlot = {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  setOpen: (open: boolean) => void;
};

const NOOP = () => {};
const CommandSlotContext = createContext<CommandSlot>({ isOpen: false, open: NOOP, close: NOOP, setOpen: NOOP });

export function useCommandSlot(): CommandSlot {
  return useContext(CommandSlotContext);
}

/** True for ⌘K on a Mac and Ctrl+K elsewhere. */
export function isCommandShortcut(event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">): boolean {
  return event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
}

export function CommandSlotProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!isCommandShortcut(event)) return;
      event.preventDefault(); // the browser's own ⌘K (search bar focus) gives way
      setOpen((was) => !was);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(() => ({ isOpen, open, close, setOpen }), [isOpen, open, close]);
  return (
    <CommandSlotContext.Provider value={value}>
      {children}
      {/*
        COMMAND LANE: mount the command bar here, driven by this context, for example
          <CommandBar isOpen={isOpen} onOpenChange={setOpen} />
        or make `useCommandBar().open` call `useCommandSlot().open` so the sidebar button, ⌘K and the bar share one state.
        Until then this slot renders nothing, and Search does nothing visible.
      */}
    </CommandSlotContext.Provider>
  );
}
