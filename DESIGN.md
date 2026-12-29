# Design principles

Status: first draft, 2026-12-28. Owner: Felipe.

This file says how the product should feel, behave and speak. It applies the principles in [PRODUCT.md](PRODUCT.md) to screens and words. Except where marked **Decided**, everything here is a proposal for Felipe to confirm.

## Who we design for

An experienced professional who has heard "no", or nothing at all, many times. They are capable, short on time, and tired of tools that overpromise. Many will be working in a second or third language **(Guess)**.

The product should feel like a frank, well-prepared colleague. It should not feel like a slot machine, a cheerleader or a form.

## Principles

### 1. Show exactly what will be sent

The approval screen shows the real resume, the real answers and the real destination. A summary can help, but never replaces them.

### 2. Make approval a real decision

Approving is a deliberate action on one application. Approve, edit and skip are all easy to find, and skipping never feels like failure.

- No preselected approval, countdown, streak or "approve all".
- Anything the user should check, such as a changed claim or an uncertain answer, comes before the approve button.

### 3. Every claim shows its source

Selecting any sentence in a tailored resume shows the evidence behind it. A sentence without evidence is marked and blocks approval until the user confirms or removes it.

### 4. Be frank, then useful

We state an objection plainly, then give the next step.

- **Yes:** "This job asks for a PMP. You haven't listed one. If you have it, add it. If it's a strict requirement, we'd skip this job."
- **No:** "Great match! Just a few small gaps."

### 5. Ask once, and only when needed

The guided interview captures a career one time and reuses it. When we ask for something new, we say why.

### 6. Say how sure we are

The product separates facts ("the listing says"), inferences ("this suggests") and unknowns. It never presents a guess as a recruiter's actual opinion.

### 7. Calm by default

One main action per screen. No badges, urgency or notifications meant to pull people back. We notify only when the user has something to decide or a reply to read.

### 8. Easy to undo, easy to leave

Drafts can be restored. Export, account deletion and cancellation are in settings, in plain words, with no obstacles. A sent application cannot be recalled, so the screen says that before approval.

## The approval screen

This is the most important screen in the product. In this order, it shows:

1. **Destination:** employer, job title, location, and the web address the application goes to.
2. **Likely objections:** hard blockers first, each with a fix or "skip".
3. **Needs your check:** unconfirmed claims, low-confidence answers, and anything we could not fill in.
4. **The full application:** resume, cover letter and every form answer, all editable.
5. **Sensitive answers:** work authorization, salary, and any voluntary questions about identity, health or background. These are never inferred. The user enters them, or confirms a saved answer.
6. **Actions:** approve and fill in, edit, skip.

After approval, we fill in the form in the user's own browser. The user checks it and presses the site's own submit button **(Decided)**. We never press it for them.

Rules:

- Editing after approval cancels the approval.
- The button names the action and the employer: "Approve and fill in Acme's form", not "Continue" or "Apply", because nothing is sent yet.
- The user keeps a copy of what they approved, with the date and time.
- We ask the user whether they submitted, unless the site clearly confirms it. We never record an application as sent on a guess.
- If they change an answer on the employer's site, our copy may differ. We say so.

## Voice and words

- Use plain, short sentences and the user's own terms for their work.
- Say "you" for the user and "we" for the product.
- Do not blame the user, the recruiter or "the algorithm".
- Do not promise interviews, offers or "beating the ATS".
- Do not use pity or hype about someone's job search.
- Name the AI's role honestly: "We drafted this from your notes. Please check it."

| Situation | Write | Avoid |
|---|---|---|
| Poor fit | "We'd skip this one. It needs an active security clearance." | "Low match score: 42%" |
| Missing evidence | "We don't have an example of this. Do you have one?" | Writing one for them |
| Rejection | "Acme said no. Your platform lane still gets the most replies." | "Don't give up! Keep applying!" |
| Error | "We couldn't send this. Nothing went to Acme. Try again, or copy the application." | "Oops! Something went wrong" |

## Languages

English, Spanish and French are the planned languages **(Decided)**. English comes first, for the Canadian test **(Decided)**.

- Keep all interface text outside the code from the first commit, so later languages don't require a rebuild.
- Leave room for longer text. Assume Spanish and French can run about 30% longer than English **(Guess)**.
- The interface language and the application language are separate choices. Someone may use the product in Spanish and apply in English.
- Quebec French is the first French we write **(Proposed)**, because Quebec is a key market. It is a full version of the product, including legal pages, help and emails, not a partial translation.
- Use a native reviewer for each market, not only a translation. Canadian French is not the same as French from France, and Spanish varies by country.
- Format dates, currency, phone numbers and addresses for the job's country.
- Resume customs vary by country, for example on photos and personal details. Check each market before launch, and never ask for a photo or age by default.

## Accessibility

Our target is [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA.

- Text contrast of at least 4.5:1, or 3:1 for large text.
- Everything works by keyboard, with visible focus.
- Touch targets of at least 24 by 24 CSS pixels, and 44 by 44 for main actions.
- Sign-in never depends on solving a puzzle or remembering a code without help. Password managers and paste always work.
- Meaning never depends on color alone. Objections have words, not only red or yellow.
- The approval screen gets tested with a screen reader before each release that changes it.

## Resumes and other documents

- One column, standard headings, real selectable text. No text inside images, and no tables for layout.
- No hidden text of any kind.
- Every document must read well to a tired human in about ten seconds **(Guess)**, and also parse cleanly.
- Offer PDF and Word, because some application forms accept only one.

## Visual direction (Guess)

No brand exists yet. Until it does:

- Neutral background, dark text and one accent color, used only for the main action.
- One readable typeface with full support for Spanish, French and Portuguese accents.
- Generous spacing on reading screens, since the user's main job is to read and decide.
- Amber or red only for real blockers, always with a label.

Define colors, spacing and type sizes as named tokens in one place, so a future brand can replace them.

## Checklist for a new screen

- [ ] What is the one decision or action here?
- [ ] Is anything shown as fact that is really an inference?
- [ ] Can the user see the source of each claim?
- [ ] Does it work by keyboard, at 200% zoom and on a phone?
- [ ] Does it hold up with text 30% longer?
- [ ] Is there any pressure to approve quickly? Remove it.

## Open questions

1. Phone, computer or both for the first version? Reviewing a full application is easier on a large screen, so the proposal is computer first **(Guess)**.
2. Is there a name, logo or color you already like?
3. Formal or informal address in Spanish ("usted" or "tú") and French ("vous" or "tu")? The proposal is "tú" and "vous" **(Guess)**.
