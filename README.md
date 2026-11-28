<p align="center">
  <img src="docs/assets/banner.svg" alt="OpenElip. An AI agent that finds jobs for you." width="100%" />
</p>

<p align="center">
  <b>An open-source AI agent that finds jobs for you, and a hiring platform you can run yourself.</b><br/>
  Run it on your laptop for your own search, or on a server for a whole college, bootcamp or company.
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#a-look-inside">Screens</a> &nbsp;·&nbsp;
  <a href="#two-ways-to-run-it">Run it for a community</a> &nbsp;·&nbsp;
  <a href="#documentation">Docs</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111111?style=flat-square" alt="MIT licence" /></a>
  <a href="https://github.com/jaiswal-naman/openelip/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/jaiswal-naman/openelip/ci.yml?branch=main&style=flat-square&label=tests&color=111111" alt="Tests" /></a>
  <a href="https://github.com/jaiswal-naman/openelip/pkgs/container/openelip-backend"><img src="https://img.shields.io/badge/docker-ghcr.io-111111?style=flat-square" alt="Docker images" /></a>
  <img src="https://img.shields.io/badge/self--hosted-yes-111111?style=flat-square" alt="Self-hosted" />
</p>

<p align="center">
  <img src="docs/assets/screens/home-light.jpg" alt="OpenElip's Today screen: how well today's five matches fit, the jobs screened out and why, the decisions waiting for you, and a box to ask your agent" width="100%" />
</p>

<p align="center"><sub>Today, in the new design: your five matches and how well each fits, everything screened out and why, the decisions waiting for you, and your agent one question away. The new design is being built into the app now; the features behind it already work.</sub></p>

## What is OpenElip?

Looking for a job is mostly reading. You scroll the same job boards every day, open long postings to find the one line that rules you out, look up each company, and write the same answers again and again.

**OpenElip gives you an AI agent that does that reading for you.** Every night it goes through new postings from real company job boards, throws out everything that breaks your rules, and checks what is left against your experience, one requirement at a time. In the morning you get **at most five jobs**, each with the exact sentence from the posting and the exact line from your resume that prove it fits.

When you pick a job, a small crew of AI helpers gets to work. They research the company from its own website, draft your application, write polite follow-ups and prepare you for the interview. **Nothing leaves without your approval, and you always submit the application yourself.**

The same platform has a side for employers. A company describes a role, sees how many people fit, and only meets candidates who said yes.

It is **software you run yourself**, not a service. There is no recruiter in the middle and no fee. You use your own AI key (OpenAI or Anthropic) or a model running on your own machine, and your data stays in your own database.

## How it works

### For someone looking for a job

```mermaid
flowchart LR
    A["Real job boards<br/>read and cleaned once"] --> B["Your rules<br/>remove the misfits"]
    B --> C["Search<br/>by skills and meaning"]
    C --> D["AI checks<br/>every must-have"]
    D --> E["Your top 5<br/>with proof"]
    E --> F["Crew prepares<br/>you approve"]
```

1. **You tell it about yourself once.** Upload your resume. The AI reads it and shows you every fact it found, each tied to the line it came from. Only facts you confirm are ever used. Then set your rules: where you can work, the lowest pay you accept, remote or office, companies to skip.
2. **It keeps a library of real jobs.** It reads public job boards of real employers, refreshes them every few hours, removes jobs that close, and folds duplicates into one. An AI reads each new posting once and writes down its requirements, marking the exact words.
3. **Every night it finds your best jobs.** Your rules remove every job that breaks them before any AI looks. Search then finds the closest jobs by skills and by meaning, so "built chatbots" still finds "develops LLM applications". An AI checks the best 40 against each must-have and quotes its evidence.
4. **You get a short list, with reasons.** At most five matches a day, each a simple table: met, partly met or missing, with proof on both sides. A **Why not** list explains every job that was held back.
5. **A crew works on the jobs you choose.** Start a campaign for a job and the agents get to work (see the crew below). Each step waits for your approval.
6. **You stay in charge.** Every step the agents take is recorded in a flight recorder, with its sources and its cost, and you can replay it.

### For a company that is hiring

```mermaid
flowchart LR
    A["Describe the role"] --> B["AI reads the requirements<br/>you check and confirm"]
    B --> C["See how many people fit<br/>no names shown"]
    C --> D["Matching candidates<br/>are asked privately"]
    D --> E["Shortlist of people<br/>who said yes"]
    E --> F["You answer each one<br/>yes or no, with a reason"]
```

A candidate's details reach an employer only after that candidate accepts the introduction. Employers answer every accepted introduction on a visible clock, so candidates are not left waiting in silence.

## Meet the crew

One agent system, with specialists that each do one job. None of them can reach the outside world without passing the Guardian and you.

| Agent | What it does for you |
| --- | --- |
| **Scout** | Runs the nightly search and picks at most five jobs worth your time. |
| **Analyst** | For a job you chose, lays out which must-haves you meet, partly meet or miss, with the evidence for each. |
| **Researcher** | Reads the company's own web pages. It keeps a fact only when it can quote the exact words and the page they came from. |
| **Writer** | Drafts your application packet: answers to common questions and a short note, built only from facts you confirmed. It cannot add experience you do not have. |
| **Chaser** | Drafts polite follow-ups at the right time, at most two per application. Each waits for your approval and can be undone for ten minutes. |
| **Coach** | Lists the interview questions the job is likely to ask, tied to its requirements and your experience. |
| **Guardian** | Checks every outgoing step twice, blocks anything you did not allow, and pauses a campaign when a posting shows scam signs, such as asking you for a fee. |
| **Agent chat** | Answers questions about your matches, applications and record, with sources. It can only suggest changes; you confirm them. |

Coming next: the **Twin**, which answers an employer's screening questions from your confirmed record, within limits you set.

## A look inside

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/matches.jpg" alt="Today's matches" /><br/><sub><b>Your matches.</b> At most five a day, each with how much of the job you already cover.</sub></td>
    <td width="50%"><img src="docs/assets/screens/match-detail.jpg" alt="A match, requirement by requirement" /><br/><sub><b>Proof for every match.</b> Each requirement, met or not, with the quote that shows it.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screens/crew.jpg" alt="The crew working on one application" /><br/><sub><b>The crew at work.</b> Who did what on an application, and what waits for you.</sub></td>
    <td><img src="docs/assets/screens/packet-approval.jpg" alt="Approving an application packet" /><br/><sub><b>You approve.</b> Read the packet, change it, then approve. Nothing goes out before.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screens/agent-chat.jpg" alt="Asking the agent" /><br/><sub><b>Ask your agent.</b> Answers come with links to the jobs and facts they used.</sub></td>
    <td><img src="docs/assets/screens/flight-recorder.jpg" alt="The flight recorder" /><br/><sub><b>Flight recorder.</b> Every step every agent took, with its sources and cost.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screens/jobs.jpg" alt="Searching jobs" /><br/><sub><b>Real jobs.</b> Search postings from company job boards by skills and meaning.</sub></td>
    <td><img src="docs/assets/screens/record.jpg" alt="Your record" /><br/><sub><b>Your record.</b> Only facts you confirmed are used, and every change is logged.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/assets/screens/settings.jpg" alt="Settings" /><br/><sub><b>You set the limits.</b> What the agents may do, when your brief arrives, what you share.</sub></td>
    <td><img src="docs/assets/screens/applications.jpg" alt="The applications board" /><br/><sub><b>Every application in one place.</b> Where each one stands, and what the crew is doing on it.</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/assets/screens/phone-today.jpg" alt="Today on a phone" width="30%" />
  &nbsp;&nbsp;
  <img src="docs/assets/screens/phone-match.jpg" alt="A match on a phone" width="30%" />
  <br/><sub>On a phone.</sub>
</p>

<details>
<summary><b>See every screen</b></summary>
<br/>

#### Today and the agent

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/Main.jpg" alt="Today" /><br/><sub>Today</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/02-today-matches.jpg" alt="Today's matches" /><br/><sub>Today's matches</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/03-today-why-not.jpg" alt="Why not" /><br/><sub>Why not</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/29-ask-the-agent.jpg" alt="Ask the agent" /><br/><sub>Ask the agent</sub></td>
  </tr>
</table>

#### Getting started

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/00-onboarding-01-today-first-open.jpg" alt="First open" /><br/><sub>First open</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/00-onboarding-02-consent.jpg" alt="AI consent" /><br/><sub>AI consent</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/00-onboarding-03-resume-read.jpg" alt="Reading your resume" /><br/><sub>Reading your resume</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/00-onboarding-04-facts.jpg" alt="Checking the facts" /><br/><sub>Checking the facts</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/00-onboarding-05-constraints.jpg" alt="Your dealbreakers" /><br/><sub>Your dealbreakers</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/00-onboarding-06-preferences.jpg" alt="Your preferences" /><br/><sub>Your preferences</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/00-onboarding-07-first-matches-step.jpg" alt="First matches" /><br/><sub>First matches</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/27-setup-model-key.jpg" alt="Model key" /><br/><sub>Model key</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/28-onboarding.jpg" alt="Consent done" /><br/><sub>Consent done</sub></td>
    <td width="50%"></td>
  </tr>
</table>

#### Matches and jobs

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/04-match-detail.jpg" alt="A match" /><br/><sub>A match</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/05-tailor-resume.jpg" alt="Tailor your resume" /><br/><sub>Tailor your resume</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/06-jobs-search.jpg" alt="Search jobs" /><br/><sub>Search jobs</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/07-job-detail.jpg" alt="A job" /><br/><sub>A job</sub></td>
  </tr>
</table>

#### Applications and the crew

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/08-applications-board.jpg" alt="Applications" /><br/><sub>Applications</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/09-campaign-packet-approval.jpg" alt="Approve the packet" /><br/><sub>Approve the packet</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/10-campaign-timeline.jpg" alt="Timeline" /><br/><sub>Timeline</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/11-campaign-dossier.jpg" alt="Company dossier" /><br/><sub>Company dossier</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/12-campaign-crew.jpg" alt="The crew" /><br/><sub>The crew</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/13-campaign-packet-blocked.jpg" alt="Blocked by the Guardian" /><br/><sub>Blocked by the Guardian</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/14-campaign-prep.jpg" alt="Interview prep" /><br/><sub>Interview prep</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/15-campaign-follow-ups.jpg" alt="Follow-ups" /><br/><sub>Follow-ups</sub></td>
  </tr>
</table>

#### Your record, agents and control

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/16-your-record.jpg" alt="Your record" /><br/><sub>Your record</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/17-agent-runs.jpg" alt="Agent runs" /><br/><sub>Agent runs</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/18-flight-recorder-list.jpg" alt="Flight recorder" /><br/><sub>Flight recorder</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/19-flight-recorder-run.jpg" alt="One run, step by step" /><br/><sub>One run, step by step</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/23-costs.jpg" alt="Costs" /><br/><sub>Costs</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/24-evals.jpg" alt="Evals" /><br/><sub>Evals</sub></td>
  </tr>
</table>

#### Hiring

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/20-hiring-roles.jpg" alt="Roles" /><br/><sub>Roles</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/21-hiring-answers.jpg" alt="Answers" /><br/><sub>Answers</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/22-hiring-team.jpg" alt="Team" /><br/><sub>Team</sub></td>
    <td width="50%"></td>
  </tr>
</table>

#### Settings and trust

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/all/26-settings.jpg" alt="Settings" /><br/><sub>Settings</sub></td>
    <td width="50%"><img src="docs/assets/screens/all/25-trust.jpg" alt="Trust" /><br/><sub>Trust</sub></td>
  </tr>
</table>

#### On a phone

<p align="center">
  <img src="docs/assets/screens/all/30-phone-today.jpg" alt="Today on a phone" width="30%" />
  &nbsp;&nbsp;
  <img src="docs/assets/screens/all/30-phone-match.jpg" alt="A match on a phone" width="30%" />
</p>

</details>

## Why people can trust it

- **Proof instead of scores.** Every match shows the sentence in the posting and the line in your resume that support it. When there is no evidence, it says "No evidence" instead of guessing.
- **Your dealbreakers are hard rules.** A job that breaks one is removed by the database itself, before any AI sees it, and a second, separate check runs before anything is shown.
- **You approve everything that goes out.** Agents research and draft. Sending waits for you, and OpenElip never submits an application on your behalf.
- **You can replay every step.** The flight recorder keeps each agent step, including the ones it blocked, with inputs, sources and cost.
- **Your data stays yours.** Everything lives in your own database. The Trust page lists exactly what leaves your machine and to whom, and you can export or delete everything.
- **Honest numbers.** Every figure on this page comes from a recorded run, and what has not been measured is said plainly [below](#what-is-built-and-what-is-measured).

## Two ways to run it

| | **On your laptop** (local mode) | **On a server** (server mode) |
| --- | --- | --- |
| **For** | One person running their own job search | A college placement cell, a bootcamp, a community or a company running a job platform for many people |
| **Sign-in** | None. Opening the app makes you its owner | Everyone signs in with a six-digit code sent by email |
| **People** | You, as both job seeker and employer | Many candidates and many employers on one platform |
| **Data** | In a database on your computer | In a database on your server |
| **Setup** | One command, below | The same stack with `APP_MODE=server`, your domain in `APP_BASE_URL`, an email provider in `SMTP_URL`, and HTTPS in front (not set up for you) |

Both run the same code, from the same Docker images.

## Quick start

> **You need:** [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2. Nothing else.

```bash
# macOS and Linux
curl -fsSL https://raw.githubusercontent.com/jaiswal-naman/openelip/main/install.sh | sh

# Windows (PowerShell)
irm https://raw.githubusercontent.com/jaiswal-naman/openelip/main/install.ps1 | iex
```

The app opens at **http://localhost:8080**. Then:

1. **Add a model key.** The Get started card on Today asks for an OpenAI or Anthropic key. It is sealed in your own database, and only its last four characters are shown again. Prefer a model on your own machine? See [Model providers](#model-providers).
2. **Agree to AI processing.** Before anything about you is sent, the app names the provider and what it receives.
3. **Upload your resume** (PDF or Word) and confirm what it read.
4. **Set your rules,** then your time zone. Your first matches arrive within minutes, and new ones every night.
5. **Ask the agent** anything on the Agent page, and watch its work under Agent runs and Flight recorder.

Job search itself works with no key. Anything that needs a model says so until you add one. The job library fills itself on the first start and refreshes every six hours.

<details>
<summary><b>More ways to install</b></summary>
<br/>

**Pre-built Docker images.**

Images are published to GitHub Container Registry for `linux/amd64` and `linux/arm64` by [`.github/workflows/images.yml`](.github/workflows/images.yml): `latest` and `main` on every push to `main`, and `1.2.3` and `1.2` for a `v1.2.3` tag.

```bash
docker pull ghcr.io/jaiswal-naman/openelip-backend:latest
docker pull ghcr.io/jaiswal-naman/openelip-web:latest
```

Then start the stack on those images instead of building them:

```bash
git clone https://github.com/jaiswal-naman/openelip.git
cd openelip
cp .env.example .env
# add these two lines to .env
#   OPENELIP_BACKEND_IMAGE=ghcr.io/jaiswal-naman/openelip-backend:latest
#   OPENELIP_WEB_IMAGE=ghcr.io/jaiswal-naman/openelip-web:latest
docker compose up -d --no-build
```

**Clone and build from source.**

```bash
git clone https://github.com/jaiswal-naman/openelip.git
cd openelip
cp .env.example .env
docker compose up -d
```

The first start builds two images, so it takes a few minutes.

> `.env.example` holds development-only keys and passwords that are public in this repository. The server refuses them as soon as `APP_BASE_URL` is not a localhost address. Option A generates its own.

**What starts.**

| Service | Port | Purpose |
| --- | --- | --- |
| **proxy** (Caddy) | `127.0.0.1:8080` | The one address for the app and the API: open http://localhost:8080 |
| **web** (Next.js) | internal `3000` | The web app |
| **api** (FastAPI) | internal `8000` | REST under `/v1`, server-sent events |
| **worker** | none | Matching, the agents, the scheduler and the mail outbox relay |
| **worker-ingest** (2 copies) | none | Fills and refreshes the job library: board fetches, requirement reading and embeddings. Set `APP_INGEST_WORKERS` to change how many run |
| **migrate** | none | Runs once: brings the schema up to date, then exits |
| **db** (PostgreSQL 17 + pgvector) | `127.0.0.1:5433` | The system of record, the queue and the vector index |
| **mail** (Mailpit) | `127.0.0.1:8025` | Local mail catcher, started by the `dev` profile that `.env.example` enables |
| **llm** (Ollama) | internal `11434` | Only with the `local-llm` profile, see [Model providers](#model-providers) |

Change a port in `.env` (`APP_HTTP_PORT`, `APP_DB_PORT`, `APP_MAIL_PORT`) if one is taken. `docker compose stop` pauses everything and `docker compose down` removes the containers; both keep your data in the `pgdata` volume. `docker compose down -v` deletes it.

</details>

<details>
<summary><b>Fill the job index by hand</b></summary>
<br/>

```bash
docker compose exec worker python -m app.cli sources discover
docker compose exec worker python -m app.cli queue list     # wait until ingest.discover shows succeeded
docker compose exec worker python -m app.cli ingest run
```

Only public, documented job-board endpoints are read, at a low request rate. OpenElip does not scrape sites behind a sign-in and does not collect people's profiles.

</details>

### Model providers

OpenElip talks to models only through its own gateway: schema-checked answers, one priced row per call, and `503 ai_disabled` when no provider is configured. **Which task uses which model, and at what price, is in [`backend/config/models.toml`](backend/config/models.toml)**; the gateway re-reads it on every call. The cost is whatever your own key is billed.

| Provider | How to set it |
| --- | --- |
| **OpenAI** | Paste the key in the app, or set `LLM_PROVIDER=openai` and `OPENAI_API_KEY` in `.env` |
| **Anthropic** | Paste the key in the app, or set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in `.env` |
| **A local OpenAI-compatible server (for example Ollama)** | Set `COMPOSE_PROFILES=dev,local-llm`, `LLM_PROVIDER=openai_compatible` and `LLM_BASE_URL=http://llm:11434/v1` in `.env`. Put the model's real name in `backend/config/models.toml` (it holds the placeholder `local-model`) and pull it: `docker compose exec llm ollama pull <name>` |

What is in `.env` wins over a key saved in the app. Nothing falls back from one provider to another. `LLM_PROVIDER=fake` replays recorded answers with no network and no cost; it is for tests and for looking around the screens that show model use, and the server refuses it in production.

OpenAI keeps API calls in abuse-monitoring logs for up to 30 days, and zero data retention needs its approval, so the AI-processing consent shows that note before anything is sent; switching provider asks you to agree again. `models.toml` records the terms as read on 2026-11-28.

To check a key, run `docker compose exec worker python -m app.platform.llm ping --email owner@example.test`, then open `/control/costs` and look for a row for the task `ping`. The scenario run in [docs/TESTING.md](docs/TESTING.md#real-model-scenario-run) used OpenAI and cost USD 0.24 for 131 model calls across every agent; yours will differ.

## Under the hood

```mermaid
flowchart TB
    Browser["Browser<br/>localhost:8080"]

    subgraph Stack ["One Docker Compose stack"]
        direction TB
        Proxy["Caddy proxy<br/>one address"]
        Web["Next.js web app"]
        API["FastAPI api<br/>REST and live streams"]
        Worker["Worker<br/>agents, matching, mail"]
        Ingest["Ingest workers<br/>fill the job library"]
        Gateway["Model gateway<br/>checks every answer, prices every call"]
        DB[("PostgreSQL 17 + pgvector<br/>records, job library, search, queue, outbox")]
    end

    Boards["Public job boards"]
    Provider["Your model<br/>OpenAI · Anthropic · local"]

    Browser --> Proxy
    Proxy --> Web
    Proxy --> API
    Web --> API
    API --> DB
    Worker <--> DB
    Ingest <--> DB
    API --> Gateway
    Worker --> Gateway
    Ingest --> Gateway
    Gateway --> Provider
    Ingest --> Boards
```

In plain words:

- **One database does the heavy lifting.** PostgreSQL holds your records, the job library, both kinds of search (keywords and meaning, through pgvector), the to-do list of background work and the outgoing mail. Keeping it in one place is what lets the important rules be enforced where the data lives: a dealbreaker always filters a job, nothing is ever sent twice, and deleting an account deletes everything.
- **Background work runs in separate workers.** The ingest workers fill and refresh the job library. The main worker runs matching, the agents and mail, so a big library refresh never makes your agent wait.
- **The agents are a durable graph.** Each campaign is a LangGraph graph saved in the database, so it survives a restart and picks up where it stopped. The rules that guard outgoing actions are plain code, not a model.
- **Every AI call goes through one gateway.** It checks each answer against a schema, records its price, and enforces budgets. Which model does which task is one file, [`backend/config/models.toml`](backend/config/models.toml).
- **Search runs on meaning as well as words.** On an OpenAI key, jobs and profiles are embedded with OpenAI's `text-embedding-3-large`; otherwise with a local model that needs no key. Keyword and meaning results are merged, after your rules have removed what does not fit.

**Built with** Python 3.11 and FastAPI, PostgreSQL 17 with pgvector, LangGraph, Next.js 16 and React 19, Caddy and Docker Compose. The full design is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/AI_SYSTEM.md](docs/AI_SYSTEM.md).

## What is built and what is measured

> **Status: first public release.** Most of the app is built and tested against recorded and invented data, and every agent has run with a real model. **No model's accuracy has been measured yet**, so this page makes no accuracy claim.

<details>
<summary><b>Full feature list</b></summary>
<br/>

#### For job seekers

| Feature | What it does |
| --- | --- |
| **Real jobs only** | Postings come from employers' public Greenhouse, Lever and Ashby boards, refreshed every 6 hours. A job that leaves its board is closed. Same-company duplicates fold into one. |
| **Search by meaning** | A plain-English query fuses keyword and vector ranking, with country and remote filters, using a local embedding model with no key, or OpenAI's embeddings on an OpenAI key. Each result shows its board and when it was last seen open. |
| **Requirements, cited** | Each open job's requirements are listed as required or preferred, with the exact words marked in the posting (needs a model key). |
| **Career record** | Upload a resume (PDF or Word). Every fact read from it is tied to the resume line it came from, and only facts you confirm are used. Add facts, hard constraints and preferences yourself. Every change is in a log. Export your data or delete your account. |
| **Matches and "Why not"** | At most five matches a day, each a requirement-by-requirement table with citations on both sides. Everything held back is listed with its reason. Save or dismiss with a reason. |
| **Today and morning brief** | Today shows the decisions waiting for you, then what was done since last time. The brief arrives daily or weekly (or is paused), in your time zone, with a one-click unsubscribe. In local mode you read it in the app; email needs server mode. |
| **Tailored resumes** | The model proposes edits; each must cite your confirmed facts and pass a code check and an entailment check. Edits that fail are removed and counted, so a tailored resume cannot add experience your record does not have. Export as DOCX or PDF. |
| **Application packets and tracker** | Drafted answers to common questions plus a short note, built only from your confirmed facts and the job's requirements. Pay, notice period, start date and work authorisation are never drafted. You submit; OpenElip records where each application stands. |

#### For hiring

| Feature | What it does |
| --- | --- |
| **Roles** | Paste a role description; its requirements are read out with the exact words marked, and you edit and confirm them before the role can be published (needs a model key). |
| **Anonymous preview** | See how many candidates fit a role before anyone is asked. |
| **Consent-first introductions** | A candidate is asked privately and sees exactly what would be shared before accepting. Nothing about a candidate reaches an employer without that action. |
| **Said-yes shortlist** | Candidates who accepted, each with the evidence for the role's requirements. |
| **Answer clock** | The employer answers each accepted introduction yes or no, always with a reason, on a visible clock; an overdue answer holds back further asks until it is given. Team members can be invited. |

One install has one owner, who can use both sides.

#### The agent and the crew

| Feature | What it does |
| --- | --- |
| **Agent page** | A chat agent that reads your record, matches, applications, campaigns and the job index, and cites what it used. Answers stream, with its tool steps visible. It can only **propose** a change to your record; nothing changes until you confirm. |
| **Researcher** | Reads the company's own public pages and keeps a claim only when its quote is an exact substring of the page it fetched. The result is a dossier: each claim with its source and time. |
| **Writer, Chaser, Coach** | The Writer drafts the packet; the Chaser drafts at most two follow-ups per campaign; the Coach prepares likely interview questions tied to the job's requirements and your facts. Every sentence is checked against its cited sources before you see it. |
| **Campaigns** | A board of campaigns and a per-campaign timeline: dossier, packet, prep, follow-ups, crew. Durable: a campaign survives a restart and picks up where it stopped. |

#### Control and trust

| Feature | What it does |
| --- | --- |
| **The Guardian** | Policy and checks that every outward action must pass, once when it is cleared and again when it runs. Blocked attempts are logged too. A posting with scam signals (a fee, documents before an interview, moving off-platform) pauses the campaign. |
| **Approvals and undo** | Approve or reject each action. An approved follow-up waits in the outbox through an undo window (ten minutes by default, 1 to 60 in settings). |
| **Autonomy settings** | Set what each kind of outward action may do. Application packets are always "ask first"; follow-up emails are "ask first" or "never". No setting lets either go out without your approval. The undo window is set here too. |
| **Flight recorder** | Every agent step, including blocked ones, is recorded and can be stepped through. |
| **Costs and budgets** | Every model call is a priced row on the Costs page. A campaign is metered against a budget (USD 0.75 by default, USD 5 per person per month) and pauses with a reason when it reaches it. |
| **Trust page** | `/trust` lists what this server sends data to. An AI-processing consent names the provider before anything identified is sent. |
| **Your data is yours** | Export everything, or delete the account and everything the system stores for you. |

</details>

<details>
<summary><b>What has been measured</b></summary>
<br/>

| What | Result |
| --- | --- |
| First run on public boards (22 November 2026, a laptop, from 185 candidate board names) | 71 live boards, 11,357 open postings, 9,996 unique jobs after folding same-company duplicates; one keyword search with a country filter took about 0.1 s (a single measurement) |
| Location parser (a 400-row labelled sample; labels drafted by an agent, review pending) | 258 of 260 test rows read correctly (0.9923, 95% interval 0.9724 to 0.9979); a place it cannot read is stored as unknown, never guessed. See [evals/location](evals/location/README.md) |
| Matching benchmark (758 public postings, 20 invented profiles, 366 labelled pairs; labels drafted by an agent, review pending) | Mean ndcg@5: keyword 0.598, vector 0.684, hybrid 0.777, hybrid plus rules 0.795, with wide intervals; no method returned a job that breaks a hard constraint. See [the report](evals/matching_benchmark/REPORT.md) |
| Embedding model (the same 366 labelled pairs; the pool came from bge-based methods, which favours bge) | Mean ndcg@5: local bge-small 0.684, OpenAI `text-embedding-3-large` at 1536 dimensions 0.796 (+0.112, 95% interval +0.058 to +0.166). See [EMBEDDINGS.md](evals/matching_benchmark/EMBEDDINGS.md) |
| Real-model runs (OpenAI key, a real resume, 16 invented postings and one live public board, 27 and 28 November 2026) | Every built agent ran: resume reading, requirement extraction, matching, tailoring, packet, chat and its record proposals, the Researcher, the Guardian, the Chaser and the Coach. 131 model calls, 0 failures, USD 0.24 in total. See [docs/TESTING.md](docs/TESTING.md#real-model-scenario-run) |

</details>

<details>
<summary><b>What is not built yet, and what is not measured</b></summary>
<br/>

- **The Twin** (answering an employer's screening questions from your record) and the **MCP interface for outside agents** are designed in [docs/](docs/OVERVIEW.md) and have database tables, but no routes or screens yet.
- The **Evals page** shows recorded results only. The simulated job market used for evaluation (the "wind tunnel") is a replay harness with no screen.
- **No model's accuracy is measured.** The gold sets exist (resumes, postings, match evidence, role descriptions), but no live gold-set run has been made. Their labels are drafted by an agent, review pending.
- **No search-quality gold set exists**, so no search quality is claimed.
- The local-model route (Ollama) and the Anthropic adapter have no recorded live run.
- Morning-brief delivery times and several limits are assumptions to tune on real mornings.

</details>

## Documentation

| Read this | To learn |
| --- | --- |
| [docs/OVERVIEW.md](docs/OVERVIEW.md) | What OpenElip is, its modules, its rules and what is built |
| [PRODUCT.md](PRODUCT.md) | The product: who it is for and what each side gets |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How the system is put together, step by step, and when it would be split |
| [docs/AI_SYSTEM.md](docs/AI_SYSTEM.md) | The model gateway, search, matching, the agent crew, the Guardian and evaluation |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Every table and the rules the database enforces |
| [docs/API.md](docs/API.md) | The REST API under `/v1` |
| [docs/FRONTEND_UI.md](docs/FRONTEND_UI.md) | The web app's pages and design |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | What each feature must do |
| [docs/TESTING.md](docs/TESTING.md) | The test plan, coverage and the real-model run |
| [docs/ROADMAP.md](docs/ROADMAP.md) | What comes next |
| [evals/README.md](evals/README.md) | Gold sets, replay checks and the matching benchmark |

## Project structure

```
openelip/
├── backend/            # Python package `app`: the FastAPI api and the worker
│   ├── app/            #   platform, trust, ingest, profile, match, brief, chat, tailor, apply,
│   │                   #   hiring, campaigns, guardian, twin, agentnet, evals
│   ├── config/         #   models.toml: which model answers which task, and its price
│   └── tests/          #   pytest, mirrors app/
├── web/                # Next.js 16 and React 19 app; Vitest tests; Playwright specs in tests/e2e
├── db/                 # Alembic migrations: the only source of the schema
├── evals/              # gold sets, recorded answers, floors, the matching benchmark, wind-tunnel scenarios
├── data/               # candidate job-board names that discovery starts from
├── docs/               # the design set and the test plan
├── scripts/            # ci-local.ps1, fresh-clone-check.ps1 (PowerShell)
├── .github/workflows/  # ci.yml, e2e.yml, images.yml
├── docker-compose.yml  # the whole stack; docker-compose.demo.yml is a throwaway demo stack
├── Caddyfile           # the one-origin proxy
├── .env.example        # development configuration
└── install.sh, install.ps1
```

## Development

> For contributors. Most users should use the [Quick start](#quick-start).

**Prerequisites:** Docker with Compose, [uv](https://docs.astral.sh/uv/) (Python 3.11), Node 22 and pnpm.

```bash
# Backend: the tests need the database
docker compose up -d db
cd backend
uv sync --frozen
uv run pytest tests -q                      # uses a database named app_test; refuses any name not ending in _test
uv run ruff check app tests ../db && uv run mypy app && uv run lint-imports

# Web
cd web
pnpm install
pnpm typecheck && pnpm lint && pnpm test --run      # tsc, eslint, vitest
```

| Layer | What it checks | How to run it |
| --- | --- | --- |
| Backend unit and integration | Logic, SQL and HTTP routes on a `_test` PostgreSQL | `uv run pytest tests -q` in `backend/` |
| Web unit | Components and helpers (Vitest, Testing Library) | `pnpm test --run` in `web/` |
| Browser | User journeys and axe accessibility scans, light and dark (Playwright) | `pnpm exec playwright test` in `web/`, against a running throwaway stack |
| Eval suites | **Replay checks of the wiring**: recorded answers go through the real code path. They show the code works, **not** how good a model is | `uv run python -m app.evals run <suite>` then `gate`, see [evals/README.md](evals/README.md) |
| Live accuracy runs (opt-in) | Measure a real model on a gold set. They gate nothing and spend your key | `python -m app.evals run <suite> --live` |

[docs/TESTING.md](docs/TESTING.md) has the full test plan, a feature-by-feature coverage matrix and the real-model scenario run. On Windows, `powershell -File scripts/ci-local.ps1` runs every gate of `ci.yml` and prints one PASS or FAIL line each.

**How it is built.** Specifications were written first, then AI coding agents implemented them phase by phase, each phase shipping with tests. The maintainer directs the design and reviews the output.

## Privacy details

- **Local first.** Your record, resumes, matches, chat and history live in a PostgreSQL database in a Docker volume on your computer. In local mode there is no account and no server run by anyone but you.
- **What leaves the computer:** calls to the **model provider you configure** (only the text a task needs; nothing with a local model). On an OpenAI key that includes embeddings: job text, search queries and, with your consent, a passage of your record are sent to OpenAI to be embedded; set `EMBEDDING_PROVIDER=local` to keep them on your machine. The workers also make requests to **public job boards and company web pages**, which carry nothing from your record, and send **email only if you set `SMTP_URL`** to a real provider. By default, mail goes to the local Mailpit.
- **Consent first.** Before anything that identifies you goes to a provider, the AI-processing consent names that provider and what it receives. The `/trust` page lists where data goes.
- **No vendor telemetry.** The local embedding library's vendor telemetry is switched off (see "Vendor telemetry" in [docs/AI_SYSTEM.md](docs/AI_SYSTEM.md)). The local embedding model is baked into the image, so it is not downloaded at runtime. The proxy writes no access log, and a test fails if resume, chat, contact or query text reaches a log, a metric or a trace.
- **Delete and export.** Export your data as an archive, or delete your account and everything the system stores for you. In local mode, `docker compose down -v` removes the database itself.

## Troubleshooting

| Problem | Solution |
| --- | --- |
| A port is already in use | Set `APP_HTTP_PORT`, `APP_DB_PORT` or `APP_MAIL_PORT` in `.env` and run `docker compose up -d` again. For the installer, set `OPENELIP_PORT` before the first install |
| The installer says a Docker project called `openelip` already runs from another folder | It will not take over another copy. Set `OPENELIP_PROJECT=openelip2` and run it again |
| "Docker is installed but not running" | Start Docker Desktop and run the command again |
| Containers restart, or the first minutes are very slow | The worker loads a local embedding model and embeds new jobs in batches on the CPU while the index first fills, which takes noticeable memory and processor time. Give Docker more memory (Docker Desktop, Settings, Resources) and run `docker compose up -d`. No minimum has been measured |
| A feature says AI is off (`503 ai_disabled`) | No usable model key is set. Paste one at `/setup`, or set it in `.env`. Job search and the rest of the app work without one |
| An uploaded resume is refused as `ai_disabled` | Reading a resume needs a model. Add a key, then upload again |
| `/jobs` is empty | The worker is still fetching boards. Check `docker compose logs worker`, or run the [commands above](#quick-start) to fetch by hand |
| Search says it fell back to keywords | No job has a vector yet, or the embedding model could not load. Keyword search keeps working; vectors arrive in batches |
| Something else | `docker compose logs --tail 50`, then open an [issue](https://github.com/jaiswal-naman/openelip/issues) |

## Contributing

Issues and pull requests are welcome. Before you open a pull request: run the checks under [Development](#development), keep each change small and covered by a test, never commit a secret, and do not state a quality number unless a recorded run produced it. To report a security problem, use GitHub's private vulnerability reporting on this repository rather than a public issue.

## Licence

[MIT](LICENSE): free to use, change and share. Third-party data and software notices are in [NOTICE](NOTICE).

<p align="center"><sub>Independent open-source project, built to study the agent-led hiring marketplace. Not affiliated with Elip.</sub></p>
