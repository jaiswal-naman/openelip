import { JobCard } from "./JobCard";
import styles from "./jobs.module.css";
import type { Job } from "./types";

/** A grid of result cards, two to a row on a wide screen. */
export function JobList({ jobs }: { jobs: Job[] }) {
  return (
    <ul className={styles.jgrid}>
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} />
      ))}
    </ul>
  );
}

/** Cards the size of the real ones, shown only while the first page loads after first paint. */
export function JobsSkeleton() {
  return (
    <ul className={styles.jgrid} aria-hidden="true">
      {[0, 1, 2, 3].map((index) => (
        <li key={index} className={`${styles.jc} ${styles.skeleton}`}>
          <span className={styles.bar} style={{ width: "70%" }} />
          <span className={styles.bar} style={{ width: "45%" }} />
          <span className={styles.bar} style={{ width: "55%" }} />
        </li>
      ))}
    </ul>
  );
}

/** The page buttons under the grid (design .pager .pg): the current page is filled and carries aria-current. */
export function Pages({ count, current, onPick }: { count: number; current: number; onPick: (page: number) => void }) {
  if (count <= 1) return <span />;
  return (
    <nav className={styles.pgs} aria-label="Pages">
      {Array.from({ length: count }, (_, index) => (
        <button
          key={index}
          type="button"
          className={styles.pg}
          aria-current={index === current ? "page" : undefined}
          aria-label={`Page ${index + 1}`}
          onClick={() => onPick(index)}
        >
          {index + 1}
        </button>
      ))}
    </nav>
  );
}
