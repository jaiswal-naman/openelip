"use client";

import { useState } from "react";
import { Form } from "react-aria-components";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { Panel } from "@/components/ui/Panel";
import { Tag } from "@/components/ui/Tag";
import { TextField } from "@/components/ui/TextField";
import { TimeZoneSelect } from "@/ui/patterns/TimeZoneSelect";
import { describeFailure } from "@/lib/api/problems";
import { useCreateOrganization } from "./api";
import { BuildingGlyph, CheckSmallGlyph, PlusGlyph } from "./glyphs";
import styles from "./desk.module.css";

export type CreatedOrganization = { name: string; timezone: string };

/**
 * "Create your organization to post roles." (design 20-hiring-roles, FRONTEND_UI 3.12, HIR-01): a name and the time zone the
 * answer deadlines are counted in. The creator becomes its owner. Once created, the panel says so and links Team and Answers;
 * `created` is held by the page, because the person's membership arrives with it and would otherwise swap the page at once.
 */
export function CreateOrganization({
  timezone,
  onTimezone,
  created,
  onCreated,
}: {
  timezone: string;
  onTimezone: (zone: string) => void;
  created: CreatedOrganization | null;
  onCreated: (organization: CreatedOrganization) => void;
}) {
  const create = useCreateOrganization();
  const [name, setName] = useState("");
  const [empty, setEmpty] = useState(false);

  return (
    <Panel
      title="Create your organization to post roles."
      sub="Name it and choose the time zone deadlines are counted in."
      delay={60}
      aside={
        <span className={styles.badge} aria-hidden="true">
          <BuildingGlyph />
        </span>
      }
    >
      {created === null ? (
        <Form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = name.trim();
            if (trimmed === "") {
              setEmpty(true);
              return;
            }
            create.mutate({ name: trimmed, timezone }, { onSuccess: () => onCreated({ name: trimmed, timezone }) });
          }}
        >
          <div className={styles.grid2}>
            <TextField
              label="Organization name"
              value={name}
              onChange={(next) => {
                setName(next);
                setEmpty(false);
              }}
              autoComplete="organization"
              maxLength={120}
              error={empty ? "Enter an organization name." : null}
            />
            <TimeZoneSelect label="Time zone" value={timezone} onChange={onTimezone} />
          </div>
          {create.isError && (
            <p role="alert" className={styles.err}>
              {describeFailure(create.error)} Nothing was created.
            </p>
          )}
          <div className={styles.acts}>
            <Button type="submit" variant="primary" size="sm" isPending={create.isPending}>
              <PlusGlyph />
              Create organization
            </Button>
            {create.isPending && (
              <span role="status" className={styles.hint}>
                Creating your organization.
              </span>
            )}
          </div>
        </Form>
      ) : (
        <div className={styles.done} role="status">
          <Tag tone="ok" icon={<CheckSmallGlyph />}>
            Created
          </Tag>
          <div className={styles.grow}>
            <b>{created.name}</b>
            <small>Time zone {created.timezone}</small>
          </div>
          <LinkButton href="/hire/roles/new" variant="primary" size="sm">
            New role
          </LinkButton>
          <LinkButton href="/hire/team" size="sm">
            Team
          </LinkButton>
          <LinkButton href="/hire/answers" size="sm">
            Answers
          </LinkButton>
        </div>
      )}
    </Panel>
  );
}
