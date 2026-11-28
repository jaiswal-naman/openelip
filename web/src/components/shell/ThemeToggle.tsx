"use client";

import { Button, Switch } from "react-aria-components";
import { useResolvedTheme } from "@/lib/theme";
import { MoonGlyph, SunGlyph } from "../icons/design";
import styles from "./header.module.css";

/**
 * The sidebar's theme row (design .modebtn): a moon and "Dark mode" in light, a sun and "Light mode" in dark, and a small
 * two-state switch that is on in dark. It starts from the system's setting, and flipping it stores light or dark.
 * The switch is named "Dark mode" in both states, so "on" always means dark to a screen reader.
 */
export function ThemeSwitch() {
  const { theme, setResolved } = useResolvedTheme();
  const dark = theme === "dark";
  return (
    <Switch className={styles.modeSwitch} isSelected={dark} onChange={(on) => setResolved(on ? "dark" : "light")} aria-label="Dark mode">
      {dark ? <SunGlyph /> : <MoonGlyph />}
      <span aria-hidden="true">{dark ? "Light mode" : "Dark mode"}</span>
      <span className={styles.track} aria-hidden="true" />
    </Switch>
  );
}

/** The phone header's round moon/sun button (design .modeicon). */
export function ThemeIconButton() {
  const { theme, toggle } = useResolvedTheme();
  const dark = theme === "dark";
  return (
    <Button className={styles.iconButton} onPress={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
      {dark ? <SunGlyph /> : <MoonGlyph />}
    </Button>
  );
}
