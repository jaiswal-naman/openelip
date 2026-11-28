"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { ArrowRightGlyph, CheckGlyph } from "@/components/icons/design";
import { Button } from "@/components/ui/Button";
import { LinkButton } from "@/components/ui/LinkButton";
import { StatTile, StatTiles } from "@/components/ui/StatTile";
import { type Step, Steps } from "@/components/ui/Steps";
import { Tag } from "@/components/ui/Tag";
import { TextField } from "@/components/ui/TextField";
import { AnthropicMark, KeyGlyph, OpenAiMark } from "@/features/onboarding/glyphs";
import { useApi } from "@/lib/api/context";
import { ApiFailure, unwrap } from "@/lib/api/errors";
import { messageFor } from "@/lib/labels";
import { localKeys, localStatusQuery } from "./queries";
import styles from "./setup.module.css";

type Provider = "anthropic" | "openai";
type Model = { provider: string; key_set: boolean; key_last4: string | null; source?: string | null };

const PROVIDER_NAMES: Record<string, string> = { anthropic: "Anthropic", openai: "OpenAI", fake: "Demo answers" };
const PROVIDERS: { value: Provider; label: string; mark: ReactNode }[] = [
  { value: "openai", label: "OpenAI", mark: <OpenAiMark /> },
  { value: "anthropic", label: "Anthropic", mark: <AnthropicMark /> },
];

// The setup comes before the seven onboarding steps; the design shows it as the first of them.
const SETUP_STEPS: Step[] = ["Get started", "AI consent", "Resume", "Facts", "Constraints", "Preferences", "First matches"].map((label, index) => ({
  label,
  state: index === 0 ? "current" : "todo",
}));

const NOT_A_KEY = "That does not look like an API key. Paste it exactly as your provider shows it, with no spaces.";

/** The page head (design 27-setup-model-key): eyebrow, title, the step indicator, what comes next and the lead. */
function Head() {
  return (
    <div className={styles.head}>
      <p className="t-eyebrow muted">Setup · Model key</p>
      <h1 className={`t-page ${styles.title}`}>Set up your model</h1>
      <Steps label="Setup steps" steps={SETUP_STEPS} />
      <p className={styles.nextup}>
        <ArrowRightGlyph size={14} />
        Next<b>AI processing</b>
      </p>
      <p className="t-lede">Your agents use the model you choose, with your own API key.</p>
    </div>
  );
}

/** The stat tiles: which provider the stack reports and whether its key is set. Left out until the API has answered. */
function ModelTiles({ model }: { model: Model }) {
  return (
    <StatTiles label="Model">
      <StatTile label="Provider" value={PROVIDER_NAMES[model.provider] ?? model.provider} />
      {/* The demo provider answers from recordings and has no key to set */}
      {model.provider !== "fake" &&
        (model.key_set ? (
          <StatTile label="Key" value={<span className={styles.ok}>Set</span>} small={model.key_last4 === null ? undefined : `ends ${model.key_last4}`} />
        ) : (
          <StatTile label="Key" value={<span className={styles.bad}>Not set</span>} />
        ))}
    </StatTiles>
  );
}

/**
 * Local mode: paste the model API key (PUT /v1/settings/model-key). The key goes to the API and is never shown again, only
 * its last four characters. When the stack runs the fake provider there is nothing to set up, and the person may go on and
 * explore with the recorded demo answers. `next` is already checked by the page.
 */
export function SetupForm({ next }: { next: string }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const providerLabel = useId();
  const status = useQuery(localStatusQuery(api));
  const [picked, setPicked] = useState<Provider | null>(null);

  const save = useMutation({
    mutationFn: (body: { provider: Provider; api_key: string }) => unwrap(api.PUT("/v1/settings/model-key", { body })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: localKeys.status });
      router.replace(next);
      router.refresh();
    },
  });

  if (status.isPending) {
    return (
      <div className={styles.page}>
        <Head />
        <p role="status" className="muted">
          Loading.
        </p>
      </div>
    );
  }
  if (status.isError) {
    return (
      <div className={styles.page}>
        <Head />
        <p role="alert" className={styles.problem}>
          Setup is for an installation running on your own computer (APP_MODE=local). It is not available here.
        </p>
      </div>
    );
  }

  const model = status.data.model;
  // The provider the stack already uses is the one offered first; anything else starts on Anthropic.
  const provider: Provider = picked ?? (model.provider === "openai" ? "openai" : "anthropic");
  const failure = save.error instanceof ApiFailure ? save.error : null;
  const problem = failure === null ? null : failure.code === "validation_failed" ? NOT_A_KEY : messageFor(failure);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate({ provider, api_key: String(new FormData(event.currentTarget).get("api_key") ?? "").trim() });
  }

  return (
    <div className={styles.page}>
      <Head />
      <ModelTiles model={model} />
      <section className={styles.panel} aria-label="Model key">
        {model.key_set && model.key_last4 !== null && (
          <div role="status" className={styles.inUse}>
            <span className={styles.kring}>
              <KeyGlyph size={17} />
            </span>
            <div>
              <b>
                A key ending in <code>{model.key_last4}</code> is in use
              </b>
              <small>{model.source === "environment" ? "Set in .env" : "Saved here"}</small>
            </div>
            <span className={styles.inUseTag}>
              <Tag tone="ok" icon={<i className="live" aria-hidden="true" />}>
                In use
              </Tag>
            </span>
          </div>
        )}
        <form onSubmit={submit} className={styles.form}>
          <fieldset className={styles.providers}>
            <legend id={providerLabel} className={styles.groupLabel}>
              Provider
            </legend>
            <div className={styles.provs}>
              {PROVIDERS.map((option) => (
                <label key={option.value} className={styles.prov} data-on={provider === option.value || undefined}>
                  <input
                    type="radio"
                    name="provider"
                    className="sr-only"
                    value={option.value}
                    checked={provider === option.value}
                    onChange={() => setPicked(option.value)}
                  />
                  <span className={styles.mark}>{option.mark}</span>
                  <b>{option.label}</b>
                  <i className={styles.radio} aria-hidden="true" />
                </label>
              ))}
            </div>
          </fieldset>
          <TextField
            name="api_key"
            type="password"
            label="API key"
            description="Paste a key from your model provider. It is sealed in the local database on this computer, and only its last four characters are ever shown again."
            autoComplete="off"
            isRequired
            error={problem}
          />
          <div className={styles.buttons}>
            <Button type="submit" variant="primary" isPending={save.isPending}>
              <CheckGlyph size={14} />
              Save key
            </Button>
            <LinkButton href={next}>{model.provider === "fake" ? "Skip for now, explore with demo data" : "Skip for now"}</LinkButton>
          </div>
        </form>
      </section>
    </div>
  );
}
