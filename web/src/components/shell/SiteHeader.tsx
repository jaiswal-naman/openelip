import styles from "./header.module.css";
import { RegisterNav } from "./RegisterNav";

/**
 * The workspace sidebar inside the frosted window: the pages down the left side. Under 64rem it becomes the phone header
 * (brand and round icon buttons, with the full list behind Menu) and a bottom tab bar. In local mode (APP_MODE=local, read on
 * the server) there is one owner and no account to switch, so the account menu gives way to the model-key cell and the hiring
 * desk is always listed.
 */
export function SiteHeader() {
  return (
    <>
      <a href="#main" className={styles.skip}>
        Skip to main content
      </a>
      <header className={styles.register}>
        <RegisterNav local={process.env.APP_MODE === "local"} />
      </header>
    </>
  );
}
