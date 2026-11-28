"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { segmentedClass } from "@/components/ui/Segmented";
import { ErrorState } from "@/components/ui/States";
import { applicationsQuery } from "@/features/applications/queries";
import { ApiFailure } from "@/lib/api/errors";
import { useApi } from "@/lib/api/context";
import { ACTION_STATUS_LABELS, ACTION_TYPE_LABELS } from "@/lib/labels";
import { CampaignHeader } from "./CampaignHeader";
import { APPROVAL_POLL_LIMIT_MS, APPROVAL_POLL_MS, CREW_REFRESH_MS, campaignQuery } from "./queries";
import { CrewTab } from "./tabs/CrewTab";
import { DossierTab } from "./tabs/DossierTab";
import { FollowUpsTab } from "./tabs/FollowUpsTab";
import { PacketTab } from "./tabs/PacketTab";
import { PrepTab } from "./tabs/PrepTab";
import { TimelineTab } from "./tabs/TimelineTab";
import { serverOffsetMs } from "./time";
import styles from "./campaigns.module.css";
import head from "./header.module.css";

const TABS = [
  { id: "timeline", label: "Timeline" },
  { id: "packet", label: "Packet" },
  { id: "dossier", label: "Dossier" },
  { id: "crew", label: "Crew" },
  { id: "prep", label: "Prep" },
  { id: "follow-ups", label: "Follow-ups" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** Every second until the deadline set by an approval, else every 15 seconds. */
function pollInterval(pollUntil: number): number {
  return Date.now() < pollUntil ? APPROVAL_POLL_MS : CREW_REFRESH_MS;
}

/**
 * One campaign (FRONTEND_UI 3.7): the header with its controls, and six tabs held in `?tab=`. The page asks again every 15
 * seconds, and every second for up to 30 seconds after an approval, until the server says the action is scheduled or blocked.
 * A campaign from an introduction has no Packet or Follow-ups tab: the candidate applies to an employer who already asked.
 */
export function CampaignView({ id }: { id: string }) {
  const api = useApi();
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [pollUntil, setPollUntil] = useState(0);
  // The tab a first visit lands on is chosen once, so approving does not move the person off the tab they are reading
  const [landing, setLanding] = useState<TabId | null>(null);
  // "Review and approve": once its tab has opened, scroll to the approve controls and focus them (then stop looking)
  const reviewing = useRef(false);
  const [, askedAgain] = useState(0); // a state change to render again when the tab is already the right one
  useEffect(() => {
    if (!reviewing.current) return;
    const target = document.querySelector<HTMLElement>("[data-approve-target]");
    if (target === null) return; // the tab is still opening: this runs again when the page changes
    reviewing.current = false;
    target.scrollIntoView({ block: "center" });
    (target.querySelector<HTMLElement>("button:not([disabled])") ?? target).focus();
  });
  const campaign = useQuery(campaignQuery(api, id, () => pollInterval(pollUntil)));
  const applications = useQuery(applicationsQuery(api));

  if (campaign.isPending) return <CampaignSkeleton />;
  if (campaign.isError) {
    if (campaign.error instanceof ApiFailure && campaign.error.status === 404) {
      return <p>This campaign does not exist, or it is not yours.</p>;
    }
    return <ErrorState what="Could not load the campaign." error={campaign.error} onRetry={() => void campaign.refetch()} />;
  }

  const data = campaign.data;
  const offsetMs = serverOffsetMs(data.server_time, campaign.dataUpdatedAt);
  const tabs = TABS.filter((tab) => !data.from_introduction || (tab.id !== "packet" && tab.id !== "follow-ups"));
  const asked = params.get("tab");
  const applicationId = (applications.data ?? []).find((item) => item.job_id === data.job.id)?.id ?? null;
  const approvedNow = () => setPollUntil(Date.now() + APPROVAL_POLL_LIMIT_MS);

  function select(tab: TabId) {
    const next = new URLSearchParams(params.toString());
    next.set("tab", tab);
    router.replace(`${path}?${next.toString()}`, { scroll: false });
  }

  // What waits for the person, for the header and the crew panel's footer: the first approval, and the tab where it is answered
  const waitingApproval = data.pending_approvals[0];
  const waitingTab = waitingApproval === undefined ? undefined : tabs.find((tab) => tab.id === (waitingApproval.kind === "submit_application" ? "packet" : waitingApproval.kind === "send_follow_up" ? "follow-ups" : ""));
  // With an approval waiting the page opens on where it is answered, unless the address names another tab
  if (landing === null) setLanding(waitingTab?.id ?? tabs[0].id);
  const selected: TabId = tabs.find((tab) => tab.id === asked)?.id ?? landing ?? waitingTab?.id ?? tabs[0].id;
  function review() {
    if (waitingTab === undefined) return;
    reviewing.current = true;
    if (selected !== waitingTab.id) select(waitingTab.id);
    askedAgain((count) => count + 1);
  }
  const waiting =
    waitingApproval === undefined || waitingTab === undefined
      ? null
      : {
          text: `${ACTION_STATUS_LABELS.awaiting_approval}: ${ACTION_TYPE_LABELS[waitingApproval.kind] ?? waitingApproval.kind}`,
          action: `Open ${waitingTab.label}`,
          onOpen: () => select(waitingTab.id),
        };

  return (
    <div className={styles.page}>
      <CampaignHeader campaign={data} applicationId={applicationId} onReview={waitingTab === undefined ? undefined : review} />
      <Tabs selectedKey={selected} onSelectionChange={(key) => select(String(key) as TabId)}>
        <TabList aria-label="Campaign sections" className={`${segmentedClass.list} ${head.tabs}`}>
          {tabs.map((tab) => (
            <Tab key={tab.id} id={tab.id} className={segmentedClass.item}>
              {tab.label}
            </Tab>
          ))}
        </TabList>
        <TabPanel id="timeline" className={head.panel}>
          <TimelineTab campaignId={data.id} />
        </TabPanel>
        <TabPanel id="packet" className={head.panel}>
          <PacketTab campaign={data} applicationId={applicationId} onApproved={approvedNow} onTimeline={() => select("timeline")} />
        </TabPanel>
        <TabPanel id="dossier" className={head.panel}>
          <DossierTab dossier={data.dossier} company={data.job.company_name || undefined} logoUrl={data.job.company_logo_url ?? undefined} />
        </TabPanel>
        <TabPanel id="crew" className={head.panel}>
          <CrewTab steps={data.steps} waiting={waiting} dossierEmpty={data.dossier !== null && data.dossier.claims.length === 0} />
        </TabPanel>
        <TabPanel id="prep" className={head.panel}>
          <PrepTab prep={data.prep} />
        </TabPanel>
        <TabPanel id="follow-ups" className={head.panel}>
          <FollowUpsTab campaign={data} offsetMs={offsetMs} onApproved={approvedNow} />
        </TabPanel>
      </Tabs>
    </div>
  );
}

/** While the campaign loads: the header's shape, so the page does not jump when it arrives. */
function CampaignSkeleton() {
  return (
    <div className={styles.page} aria-busy="true">
      <p role="status" className="sr-only">
        Loading the campaign...
      </p>
      <div className={head.skeleton} style={{ height: 60 }} />
      <div className={head.skeleton} style={{ height: 96 }} />
      <div className={head.skeleton} style={{ height: 46, width: 480, maxWidth: "100%" }} />
      <div className={head.skeleton} style={{ height: 360 }} />
    </div>
  );
}
