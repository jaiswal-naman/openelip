"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { LinkButton } from "@/components/ui/LinkButton";
import { DataTable } from "@/components/ui/DataTable";
import { Panel } from "@/components/ui/Panel";
import { Pill } from "@/components/ui/Pill";
import { StatTile, StatTiles } from "@/components/ui/StatTile";
import { ErrorState } from "@/components/ui/States";
import { ROLE_STATUS_LABELS } from "@/lib/labels";
import { type RoleListItem, useMembership, useOrg, useRoles } from "./api";
import { AnswerDeadline } from "./AnswerDeadline";
import { CreateOrganization, type CreatedOrganization } from "./CreateOrganization";
import { PlusGlyph } from "./glyphs";
import { HiringHead } from "./HiringHead";
import { OrgName } from "./HiringShell";
import { Invitations } from "./Invitations";
import styles from "./desk.module.css";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const target = (role: RoleListItem) => (role.status === "draft" ? `/hire/roles/${role.id}` : `/hire/shortlist/${role.id}`);
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const noSubscription = () => () => {};

/** /hire/roles: the organization's roles and what is owed, or, with no organization, invitations and the create form. */
export function RolesList() {
  const { membership, invitations, isLoading } = useMembership();
  // Held here, so the "Created" row stays after the new membership arrives with the person's details.
  const [created, setCreated] = useState<CreatedOrganization | null>(null);
  // The server cannot know the browser's zone, so it renders UTC and the browser its own zone after hydration (without this
  // the two first renders disagree: React #418). A zone the person picks wins over the detected one.
  const detected = useSyncExternalStore(noSubscription, browserZone, () => "UTC");
  const [chosen, setTimezone] = useState<string | null>(null);
  const timezone = chosen ?? detected;

  if (isLoading) {
    return (
      <>
        <HiringHead title="Roles" lead={<p>Loading your hiring desk.</p>} />
        <div className={styles.skeleton} role="status" aria-label="Loading your hiring desk" />
      </>
    );
  }
  if (membership === null || created !== null) {
    return (
      <>
        <HiringHead title="Roles" lead={<p>Create your organization, or join one you were invited to, to post roles.</p>} />
        {created === null && <Invitations invitations={invitations} />}
        <CreateOrganization timezone={timezone} onTimezone={setTimezone} created={created} onCreated={setCreated} />
        <AnswerDeadline timeZone={created?.timezone ?? timezone} />
      </>
    );
  }
  return <Roles orgId={membership.id} orgName={membership.name} synthetic={membership.is_synthetic} />;
}

function Roles({ orgId, orgName, synthetic }: { orgId: string; orgName: string; synthetic: boolean }) {
  const roles = useRoles(orgId);
  const org = useOrg(orgId);
  const list = roles.data ?? [];
  const owed = list.reduce((sum, role) => sum + role.answers_owed, 0);
  const overdue = list.reduce((sum, role) => sum + role.answers_overdue, 0);
  const loaded = roles.data !== undefined;
  const count = (value: number) => (loaded ? value : "…");

  return (
    <>
      <HiringHead
        title="Roles"
        lead={
          <>
            <OrgName name={orgName} synthetic={synthetic} />
            <span>The roles you posted, who said yes to each, and the answers you owe.</span>
          </>
        }
      />
      {/* Every number is counted from the role list itself; nothing is guessed. */}
      <StatTiles label="Your roles in numbers">
        <StatTile label="Open roles" value={count(list.filter((role) => role.status === "open").length)} />
        <StatTile label="Drafts" value={count(list.filter((role) => role.status === "draft").length)} />
        <StatTile label="Said yes" value={count(list.reduce((sum, role) => sum + role.said_yes, 0))} small="Candidates who accepted" />
        <StatTile label="Answers owed" value={count(owed)} small={overdue > 0 ? <span className={styles.overdue}>{overdue} overdue</span> : "None overdue"} />
      </StatTiles>

      <Panel
        title="Your roles"
        sub="An open role opens its shortlist; a draft opens its intake."
        delay={60}
        aside={
          <LinkButton href="/hire/roles/new" variant="primary" size="sm">
            <PlusGlyph />
            New role
          </LinkButton>
        }
      >
        {roles.isError ? (
          <ErrorState what="Could not load your roles." error={roles.error} onRetry={() => void roles.refetch()} />
        ) : !loaded ? (
          <div className={styles.skeleton} role="status" aria-label="Loading your roles" />
        ) : list.length === 0 ? (
          <p className={styles.hint}>No roles yet. Describe one to see who would be asked.</p>
        ) : (
          <DataTable label="Roles" maxHeight="26rem">
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col" className={styles.num}>
                  Said yes
                </th>
                <th scope="col" className={styles.num}>
                  Answers owed
                </th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {list.map((role) => (
                <tr key={role.id}>
                  <td>
                    <Link href={target(role)} className={styles.cellTitle}>
                      {role.title}
                    </Link>
                  </td>
                  <td>
                    <Pill tone={role.status === "open" ? "ok" : "stage"}>{ROLE_STATUS_LABELS[role.status]}</Pill>
                  </td>
                  <td className={styles.num}>{role.said_yes === 0 ? "-" : role.said_yes}</td>
                  <td className={`${styles.num} ${role.answers_overdue > 0 ? styles.overdue : ""}`}>
                    {role.answers_owed === 0 ? "-" : role.answers_overdue > 0 ? `${role.answers_owed} (${role.answers_overdue} overdue)` : role.answers_owed}
                  </td>
                  <td className={styles.nowrap}>
                    <span className="t-data">{day(role.updated_at)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Panel>

      {org.data !== undefined && <AnswerDeadline timeZone={org.data.timezone} />}
    </>
  );
}
