import { ShieldCheck } from "lucide-react";
import styles from "./workspace-page.module.css";

export function WorkspaceHero({
  art,
  title,
  description,
  initials,
}: {
  art: "text" | "image" | "history" | "profile";
  title: string;
  description: string;
  initials?: string;
}) {
  return (
    <header className={styles.hero} data-art={art}>
      {art === "profile" ? (
        <div className={styles.monogram} aria-hidden="true">
          <span>{initials}</span>
        </div>
      ) : (
        <div className={styles.photograph} aria-hidden="true" />
      )}
      <div className={styles.intro}>
        {(art === "text" || art === "image") && (
          <span className={styles.provider}>
            <ShieldCheck size={15} aria-hidden="true" />
            Azure Content Safety
          </span>
        )}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </header>
  );
}
