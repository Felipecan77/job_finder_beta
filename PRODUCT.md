# Product principles

Status: first draft, 2026-12-28. Owner: Felipe.

This file says what we build, for whom, and how we choose between options. If a feature conflicts with a principle here, change the feature, or change this file on purpose and record why.

How to read it:

- **Decided**: Felipe has confirmed it.
- **Proposed**: a recommendation waiting for confirmation.
- **Guess**: judgment without evidence yet. Test it before relying on it.

Related files: [DESIGN.md](DESIGN.md), [SECURITY.md](SECURITY.md). Background and market research: [product concept](https://claude.ai/artifact/TLNynw73cMv9BNztRyPumW).

## What it is

A job application assistant for experienced people with broad skills. It turns a wide career into a few clear, truthful profiles, shows why a specific employer might say no, prepares the application, and fills in the form only after the user approves that application. The user presses submit, in their own browser. **(Decided)**

## Who it is for

- **User (Decided):** experienced, multi-skilled people who are filtered out by applicant tracking systems (ATS) and HR screening.
- **First profession (Decided):** technical project managers and product managers.
- **Experience level (Guess):** 10 or more years, across several functions, industries or countries.
- **First test (Decided):** Canada, in English, without Quebec residents.
- **Quebec (Decided):** a key market for the product. It waits only until French and the privacy work are ready, and we design for it from the start. The proposal is to open it right after the first test, before the USA.
- **Markets (Decided):** Canada, USA, Mexico, Colombia, Chile, Brazil, Argentina, Costa Rica and Panama.
- **Languages (Decided):** English, Spanish and French. Portuguese for Brazil is an open question.

It is not for people who want to send hundreds of applications unattended. Other products do that.

## The problem

A recruiter cannot quickly tell what a multi-skilled person is for, or doubts they will stay. The evidence we found suggests most ATS software does not reject resumes by itself; knockout questions, volume and human doubt matter more. That evidence is thin (a small recruiter survey published by a resume vendor), so treat it as a working belief.

This means we do not promise to "beat the ATS". We promise to help the person be understood.

## Principles

Listed in priority order. When two conflict, the higher one wins.

### 1. Truth only

Every claim in a resume, answer or message traces back to something the user told us and confirmed. We never invent or inflate a title, date, skill, number, qualification or work authorization.

- **In practice:** if the evidence is missing, we ask the user or leave it out.
- **We say no to:** hidden keywords, invented experience, and "make it sound like I did this".

### 2. The user approves every application

Nothing is sent without the user approving that specific application, after seeing exactly what will be sent. The user presses the final submit button in their own browser. **(Decided)**

- **In practice:** one approval covers one application to one job. If anything changes after approval, we ask again.
- **We say no to:** unattended applying, "approve all", and approval by default or by timeout.

### 3. The user's data belongs to the user

We collect the least we need, use it only for that person's job search, and let them export or delete it.

- **In practice:** each new field we store needs a stated reason. See [SECURITY.md](SECURITY.md).
- **We say no to:** selling data, or sharing it with employers or recruiters without the user's action.

### 4. Interviews, not applications

Success is more interviews from fewer, better applications.

- **In practice:** "skip this one" is a good result, and we say so when a job is a poor fit.
- **We say no to:** daily application targets, volume leaderboards and pay-per-application credits.

### 5. Breadth is a strength to explain

We never tell people to hide their career. We help them choose what to lead with.

- **In practice:** two or three career lanes, each with its own headline, story and resume built from the same facts.
- **We say no to:** one generic resume for everything, or a different identity for every job.

### 6. Say the hard thing early

Before the user spends time, we show the likely objections: hard blockers, unclear fit, seniority and commitment.

- **In practice:** each objection comes with a truthful fix or a recommendation to skip.
- **We say no to:** a single "ATS score" that hides the reasoning, and promises of results we cannot support.

### 7. Respect the other side

Recruiters are overloaded and job sites have rules. We add good applications, not noise, and follow each site's terms.

- **In practice:** where a site does not allow automation, we give the user a ready-to-paste application instead.
- **We say no to:** solving CAPTCHAs for the user, hiding automation, or working around a site's limits.

### 8. Honest business

Hidden costs and billing after cancellation are common complaints about products in this category. We earn trust by doing the opposite.

- **In practice:** a public price, cancellation in the product, and no charge after cancelling.

### 9. Local, not only translated

Each country has its own job sites, resume customs, prices and laws. A country is supported only when those have been checked.

## How we decide what to build

A feature should pass all five questions:

1. Does it help the user get more interviews per application, or make a better decision?
2. Can every statement it produces be traced to the user's evidence?
3. Does the user stay in control of what is sent?
4. Does it work within the job site's rules?
5. Is the extra data it needs worth the risk of holding it?

## Scope of the product's first version (Proposed)

The first build **(Decided, 2026-12-29)** is smaller: a private app on one person's Mac that takes a job from link or pasted text to an approved application. The user copies the answers and submits. Form filling, outreach drafts, accounts and hosting come later.

| Included | Later | Left out on purpose |
|---|---|---|
| Resume import and guided interview | Job discovery and matching | Applying without approval |
| Two or three career lanes | More application systems and job boards | Live answers during interviews |
| Paste a job link, get the recruiter review | Contact finding | Hidden keywords or invented experience |
| Tailored resume and commitment story | Interview preparation | A single "ATS score" |
| Form filling in the user's browser, after approval; the user submits | Coach or outplacement version | Pay-per-application credits |
| Outreach draft and simple outcome tracker | | |

## How we measure success

- **Main measure (Proposed):** interviews per 100 applications, compared with the same person's rate before using the product.
- **Reference point:** Ashby reported about 3% of inbound applications reaching an interview (2021 to 2024). Its customers may not match our users.
- **Must stay at zero:** applications sent without approval, and claims sent that the user did not confirm.
- **Not a goal:** number of applications sent.

First test **(Guess on size)**: run the service by hand for 15 to 20 technical project and product managers in Canada, over four to six weeks.

## Open questions

1. Which application systems come first?
2. Who pays: the job seeker, a coach, or an outplacement firm?
3. Will Brazil get a Portuguese version, or wait?
4. Is the first user employed and looking, or out of work and in a hurry?
5. What is the product called? "Job_Finder_Beta" is the working name.

## Decision log

| Date | Decision |
|---|---|
| 2026-12-28 | The product applies to jobs, and the user approves each application |
| 2026-12-28 | Nine target countries; English, Spanish and French |
| 2026-12-28 | First test in Canada, in English |
| 2026-12-28 | First profession: technical project managers and product managers |
| 2026-12-28 | After approval, the user submits in their own browser; we hold no job site passwords |
| 2026-12-28 | Quebec stays out of the first test, and is a key market after it |
| 2026-12-28 | Every product repository carries its version history on GitHub |
| 2026-12-28 | Every product repository carries PRODUCT.md, DESIGN.md and SECURITY.md |
| 2026-12-29 | The first build runs on one Mac for one person, without form filling; TypeScript, Next.js, SQLite and the Claude API |
