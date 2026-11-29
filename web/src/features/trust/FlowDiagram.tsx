import type { Subprocessor } from "@/lib/api/types";
import { flowLabel, kindLabel, serviceKey } from "./trust";
import styles from "./trust.module.css";

const ROW = 76; // vertical distance between two services on the right
const TOP = 17; // the first service's top edge
const NODE_H = 50;

/** A service's mark inside its circle: the model provider's three orbits, the email host's envelope, or a plain dot. */
function Mark({ kind, cx, cy }: { kind: string; cx: number; cy: number }) {
  if (kind === "model_provider") {
    return (
      <g className={styles.ndI} fill="none" strokeWidth="1.6">
        <ellipse cx={cx} cy={cy} rx="3.6" ry="8" />
        <ellipse cx={cx} cy={cy} rx="3.6" ry="8" transform={`rotate(60 ${cx} ${cy})`} />
        <ellipse cx={cx} cy={cy} rx="3.6" ry="8" transform={`rotate(120 ${cx} ${cy})`} />
      </g>
    );
  }
  if (kind === "email") {
    return (
      <g className={styles.ndM} fill="none" strokeWidth="1.6" strokeLinejoin="round">
        <rect x={cx - 8} y={cy - 6} width="16" height="12" rx="2.5" />
        <path d={`M${cx - 7.5} ${cy - 4.5}l7.5 5.5 7.5-5.5`} />
      </g>
    );
  }
  return <circle className={styles.ndDot} cx={cx} cy={cy} r="3" />;
}

/**
 * "Where data goes" (design 25-trust): this server on the left, a dashed line to every outside service in the running
 * configuration, each line labelled with what travels on it. Only what the API lists is drawn; the aria-label says it in words.
 */
export function FlowDiagram({ items }: { items: Subprocessor[] }) {
  const height = Math.max(1, items.length) * ROW - (ROW - NODE_H) + TOP * 2;
  const mid = height / 2;
  const said = items.map((item) => `${item.name}, ${kindLabel(item.kind).toLowerCase()}, for ${flowLabel(item)}`).join("; ");
  const label =
    items.length === 0
      ? "This server sends data to no outside service."
      : `This server sends data to ${items.length} ${items.length === 1 ? "service" : "services"}: ${said}.`;

  return (
    <svg viewBox={`0 0 720 ${height}`} role="img" aria-label={label} className={styles.flow}>
      {items.map((item, index) => {
        const y = TOP + index * ROW + NODE_H / 2;
        return (
          <path
            key={serviceKey(item)}
            className={item.kind === "model_provider" ? styles.fA : styles.fB}
            d={`M196 ${mid} C 320 ${mid}, 340 ${y}, 462 ${y}`}
            fill="none"
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />
        );
      })}
      {items.map((item, index) => {
        const y = TOP + index * ROW + NODE_H / 2;
        const text = flowLabel(item);
        const width = Math.max(64, text.length * 6.4 + 22);
        const lead = item.kind === "model_provider";
        return (
          <g key={serviceKey(item)}>
            <rect className={lead ? styles.pa : styles.pb} x={338 - width / 2} y={y - 11} width={width} height="22" rx="11" />
            <text className={lead ? styles.paT : styles.pbT} x="338" y={y + 4} textAnchor="middle" fontSize="11.5" fontWeight="500">
              {text}
            </text>
          </g>
        );
      })}
      <rect className={styles.srv} x="16" y={mid - 25} width="180" height="50" rx="25" />
      <rect className={styles.srvS} x="30" y={mid - 12} width="24" height="24" rx="7" fill="none" strokeWidth="1.8" />
      <circle className={styles.srvS} cx="42" cy={mid} r="5" fill="none" strokeWidth="1.8" />
      <text className={styles.srvT} x="64" y={mid + 5} fontSize="14" fontWeight="600">
        This server
      </text>
      {items.map((item, index) => {
        const top = TOP + index * ROW;
        const cy = top + NODE_H / 2;
        const name = item.name.length > 26 ? `${item.name.slice(0, 25)}…` : item.name;
        return (
          <g key={serviceKey(item)}>
            <rect className={styles.nd} x="462" y={top} width="242" height={NODE_H} rx="25" />
            <circle className={styles.nd} cx="487" cy={cy} r="15" />
            <Mark kind={item.kind} cx={487} cy={cy} />
            <text className={styles.nt} x="512" y={cy - 3} fontSize="14" fontWeight="600">
              {name}
            </text>
            <text className={styles.ns} x="512" y={cy + 13} fontSize="11">
              {kindLabel(item.kind)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
