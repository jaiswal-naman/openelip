"use client";

import { useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Panel } from "@/components/ui/Panel";
import { StatTile, StatTiles } from "@/components/ui/StatTile";
import { ErrorState } from "@/components/ui/States";
import { Tag } from "@/components/ui/Tag";
import { TextField } from "@/components/ui/TextField";
import { NativeSelect } from "@/ui/patterns/NativeSelect";
import { describeFailure } from "@/lib/api/problems";
import { MEMBER_STATUS_LABELS, ORG_ROLE_LABELS } from "@/lib/labels";
import { type Member, type OrgRole, useChangeMemberRole, useClaimOwnership, useInvite, useMembership, useOrg, useRemoveMember } from "./api";
import { ConfirmDialog } from "./ConfirmDialog";
import { NotSetUp } from "./DeskEmpty";
import { HiringHead } from "./HiringHead";
import { OrgName } from "./HiringShell";
import styles from "./desk.module.css";

/** /hire/team: members and pending invitations. Hidden buttons are for clarity; the server enforces who may do what (T-06-37). */
export function Team() {
  const { membership, isLoading } = useMembership();
  if (isLoading) {
    return (
      <>
        <HiringHead title="Team" lead={<p>Loading your hiring desk.</p>} />
        <div className={styles.skeleton} role="status" aria-label="Loading your hiring desk" />
      </>
    );
  }
  if (membership === null) {
    return (
      <>
        <HiringHead title="Team" lead={<p>Your hiring desk is not set up yet.</p>} />
        <NotSetUp art="team" />
      </>
    );
  }
  return <TeamOf orgId={membership.id} orgName={membership.name} synthetic={membership.is_synthetic} />;
}

function TeamOf({ orgId, orgName, synthetic }: { orgId: string; orgName: string; synthetic: boolean }) {
  const org = useOrg(orgId);
  const change = useChangeMemberRole(orgId);
  const remove = useRemoveMember(orgId);
  const claim = useClaimOwnership(orgId);
  const mine = org.data?.role;
  const canManage = mine === "owner" || mine === "admin";

  const head = (
    <HiringHead
      title="Team"
      lead={
        <>
          <OrgName name={orgName} synthetic={synthetic} />
          {mine !== undefined && <span>{canManage ? "Who can act for this organization." : "Owners and admins invite people and change roles."}</span>}
        </>
      }
    />
  );
  if (org.isError)
    return (
      <>
        {head}
        <ErrorState what="Could not load your team." error={org.error} onRetry={() => void org.refetch()} />
      </>
    );
  if (org.data === undefined || mine === undefined)
    return (
      <>
        {head}
        <div className={styles.skeleton} role="status" aria-label="Loading your team" />
      </>
    );

  const { members } = org.data;
  const owners = members.filter((member) => member.role === "owner" && member.status === "active").length;
  const failure = change.error ?? claim.error;

  return (
    <>
      {head}
      <StatTiles label="Your team in numbers">
        <StatTile label="Members" value={members.filter((member) => member.status === "active").length} />
        <StatTile label="Invited" value={members.filter((member) => member.status === "invited").length} small="Waiting to join" />
        <StatTile label="Your role" value={ORG_ROLE_LABELS[mine]} />
      </StatTiles>

      {owners === 0 && mine === "admin" && (
        <Panel title="This organization has no owner." sub="An admin can take ownership so someone can manage it." delay={30}>
          <div className={styles.acts}>
            <Button variant="primary" isPending={claim.isPending} onPress={() => claim.mutate()}>
              Claim ownership
            </Button>
          </div>
        </Panel>
      )}
      {failure && (
        <p role="alert" className={styles.problem}>
          {describeFailure(failure)}
        </p>
      )}

      <Panel title="Members" sub={`${members.length} ${members.length === 1 ? "person" : "people"}, with their role and status`} delay={60}>
        <DataTable label="Members" maxHeight="24rem">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Role</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.member_id}>
                <td className={`${styles.cellTitle} ${styles.nowrap}`}>{member.display_name ?? "-"}</td>
                <td className={styles.nowrap}>{member.email ?? "-"}</td>
                <td className={styles.roleCell}>
                  {canManage && member.role !== "owner" ? (
                    <NativeSelect
                      label={`Role of ${member.email ?? member.display_name ?? "member"}`}
                      value={member.role}
                      options={(["member", "admin"] as const).map((role) => ({ value: role, label: ORG_ROLE_LABELS[role] }))}
                      onChange={(role) => change.mutate({ memberId: member.member_id, role: role as OrgRole })}
                    />
                  ) : (
                    ORG_ROLE_LABELS[member.role]
                  )}
                </td>
                <td className={styles.nowrap}>
                  <Tag tone={member.status === "active" ? "ok" : member.status === "invited" ? "warn" : "neutral"}>{MEMBER_STATUS_LABELS[member.status]}</Tag>
                </td>
                <td>{canManage && !(member.role === "owner" && owners <= 1) && <RemoveButton member={member} onRemove={() => remove.mutateAsync(member.member_id)} />}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </Panel>

      {canManage && <InviteForm orgId={orgId} />}
    </>
  );
}

function RemoveButton({ member, onRemove }: { member: Member; onRemove: () => Promise<unknown> }) {
  const pending = member.status === "invited";
  const who = member.email ?? member.display_name ?? "this member";
  return (
    <ConfirmDialog
      trigger={pending ? "Revoke" : "Remove"}
      triggerLabel={pending ? `Revoke invitation for ${who}` : `Remove ${who}`}
      title={pending ? "Revoke this invitation?" : "Remove this member?"}
      confirm={pending ? "Revoke" : "Remove"}
      onConfirm={onRemove}
    >
      {pending ? `${who} will no longer be able to join.` : `${who} loses access to this organization's roles and answers.`}
    </ConfirmDialog>
  );
}

function InviteForm({ orgId }: { orgId: string }) {
  const invite = useInvite(orgId);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  return (
    <Panel title="Invite by email" sub="They join from the Roles page once signed in with this address." delay={120}>
      <Form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          invite.mutate({ email: email.trim(), role }, { onSuccess: () => setEmail("") });
        }}
      >
        <div className={styles.inviteRow}>
          <TextField label="Email address" type="email" value={email} onChange={setEmail} isRequired />
          <NativeSelect
            label="Role"
            value={role}
            options={(["member", "admin"] as const).map((value) => ({ value, label: ORG_ROLE_LABELS[value] }))}
            onChange={(value) => setRole(value as "member" | "admin")}
          />
          <Button type="submit" variant="primary" isPending={invite.isPending}>
            Send invitation
          </Button>
        </div>
        {invite.isError && (
          <p role="alert" className={styles.problem}>
            {describeFailure(invite.error)}
          </p>
        )}
        {invite.isSuccess && <p role="status">Invitation sent.</p>}
      </Form>
    </Panel>
  );
}
