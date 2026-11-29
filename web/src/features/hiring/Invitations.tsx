"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { describeFailure } from "@/lib/api/problems";
import { ORG_ROLE_LABELS } from "@/lib/labels";
import { type Invitation, useJoinOrganization } from "./api";
import styles from "./desk.module.css";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Pending invitations to the person's address, each with Join (INDEX deviation 19). Nothing shows when there are none. */
export function Invitations({ invitations }: { invitations: Invitation[] }) {
  const router = useRouter();
  const join = useJoinOrganization();
  if (invitations.length === 0) return null;
  return (
    <Panel title="You were invited" sub="Join to see the organization's roles and the answers it owes." delay={30}>
      <ul className={styles.invites}>
        {invitations.map((invitation) => (
          <li key={invitation.organization_id}>
            <span className={styles.grow}>
              <b>{invitation.organization_name}</b>
              <small>
                As {ORG_ROLE_LABELS[invitation.role].toLowerCase()} · invited {day(invitation.invited_at)}
              </small>
            </span>
            <Button
              variant="primary"
              size="sm"
              aria-label={`Join ${invitation.organization_name}`}
              isPending={join.isPending && join.variables === invitation.organization_id}
              onPress={() => join.mutate(invitation.organization_id, { onSuccess: () => router.refresh() })}
            >
              Join
            </Button>
          </li>
        ))}
      </ul>
      {join.isError && (
        <p role="alert" className={styles.problem}>
          {describeFailure(join.error)} You did not join.
        </p>
      )}
    </Panel>
  );
}
