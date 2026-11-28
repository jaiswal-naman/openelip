import { buttonClass } from "@/components/ui/buttonStyles";
import styles from "./matchDetail.module.css";

/** A line-outline pill (design `.pillbtn.line`): the ghost pill's shape with a hairline instead of a fill. */
export const lineButton = (size: "sm" | "md" = "sm") => `${buttonClass("secondary", size)} ${styles.line}`;
