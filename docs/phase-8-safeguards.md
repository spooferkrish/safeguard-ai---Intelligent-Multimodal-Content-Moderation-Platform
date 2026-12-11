# Phase 8 safeguards and evaluation

## Moderation behavior

The existing Azure four-category analysis remains authoritative evidence. Local
rules may require review or block content without changing Azure severity scores.
Decisions capture the policy version, thresholds, and phrase rules used at the
start of the request. Activating another version does not reclassify old records.

Administrators publish up to 50 phrases per immutable policy version. Each phrase
is at most 120 characters and requires either review or blocking. Matching uses
Unicode NFKC, case folding, collapsed whitespace, and literal substrings. The
decision reason identifies matching rule positions in the captured list. This is
not regex, fuzzy matching, or an Azure-managed remote blocklist; literal matching
can overmatch substrings and miss spelling changes or obfuscation.

Text requests accept `language` (`en`, `si`, `ta`, `und`) and optional `context`
(1,000 characters maximum). Existing callers default to English. Sinhala/Tamil
script overrides an English declaration; mixed scripts and other non-Latin
letters route conservatively to review. Sinhala, Tamil, and uncertain text cannot
receive automatic approval. Existing Azure or custom blocks remain blocked.
Context is untrusted reviewer information and can require review, never weaken a
block. It is not sent as a trusted instruction to the model.

Script checks are not a language identification model. Latin transliteration and
Latin-only code switching cannot reliably be identified; users must declare the
original language. Fluent human review is needed for Sinhala/Tamil. This text
routing does not establish multilingual OCR or image moderation coverage.

Rewriting remains one guarded OpenAI call followed by independent Content Safety
validation. Non-English/uncertain text and submissions with context are ineligible
for automatic rewriting. Candidates must satisfy captured phrase rules as well
as severity requirements. Evidence contract 2 records the shield state; contract
1 remains readable without inventing historical shield checks or language labels.
Acceptance rechecks current policy. No rewrite publishes or approves the source.

## Prompt Shields

The existing Content Safety resource supports the verified endpoint:

`POST /contentsafety/text:shieldPrompt?api-version=2024-09-01`

Only untrusted source text is sent as `userPrompt`; `documents` is empty because
this app does not retrieve documents or use tools. Never send the system prompt
to this endpoint. The result is a strictly validated Boolean `attackDetected`,
not a confidence percentage. Runtime does not fabricate calibrated confidence.

Set the following in ignored `backend/.env`, then restart the backend:

```dotenv
AZURE_PROMPT_SHIELDS_ENABLED=true
```

Default is false for resources whose capability is unknown. This local resource
was successfully probed and the private setting was enabled during Phase 8.
An enabled check runs before the OpenAI request. Attack detection, unsupported
capability, authentication failure, throttling, malformed output, or timeout
withholds rewriting and records a sanitized outcome. There is no silent bypass,
automatic retry, alternate region, new resource, or fallback provider.

Screening adds one Content Safety request per eligible rewrite; it adds no OpenAI
classification request. Existing student OpenAI limits still apply.

References: [Prompt Shields guidance](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/concepts/jailbreak-detection),
[REST quickstart](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/quickstart-jailbreak),
[language and region considerations](https://learn.microsoft.com/en-us/azure/ai-services/content-safety/region-availability).
Microsoft documents eight trained-and-tested harm-classification languages;
Sinhala and Tamil are outside that set. Prompt Shields is primarily evaluated on
English. These capabilities must not be presented as validated Sinhala/Tamil AI.

## Duplicates and feedback

New submissions retain an indexed SHA-256 fingerprint of normalized text or
sanitized image bytes. A match is checked only within the same owner and content
type. The public DTO exposes a Boolean, never a fingerprint, another user's
existence, or a matching record ID. Matches remain advisory and do not reuse a
decision, skip Azure, or bypass quotas. Historical fingerprints remain null;
Phase 8 does not silently rewrite private historical images or backfill content.

Reviewers can attach false-positive, false-negative, language-issue, or
missing-context tags to an existing decision/handoff. Tags, comments, status, and
audit commit atomically under the existing stale-action and role checks. Feedback
is visible to the submitter and authorized staff. It is an assessment, not
validated ground truth, automatic retraining, or automatic policy publication.

## Evaluation commands and spending limits

Run from `backend/`:

```powershell
# Offline dataset/metric framework; no Azure or OpenAI requests.
.\.venv\Scripts\python.exe -m app.cli evaluate

# Explicit opt-in, at most eight Content Safety requests including shield probes.
.\.venv\Scripts\python.exe -m app.cli evaluate --live --max-requests 8 --shields
```

There are 24 synthetic cases: eight per English/Sinhala/Tamil, covering safe,
offensive, harmful, and ambiguous content. All labels are provisional. In
particular, a fluent Sinhala/Tamil annotator has not validated translations or
category labels. Offensive language is not automatically protected-class hate.
Ambiguous cases have no binary gold label.

The offline metric function accepts explicit per-case predictions and reports
TP/FP/FN/TN, precision, recall, F1, false-positive/negative rates, category and
language slices, and micro aggregates. Zero denominators are null (not zero
accuracy); provisional and reviewed labels are separate. Missing predictions and
provider failures are not safe outcomes. Threshold-only model decisions and
final pipeline decisions are separate; language review cannot inflate recall.

The CLI's initial cloud smoke selects one safe and one harmful case per language,
with up to two optional shield probes. The request cap includes failures and
shield calls. No OpenAI module or evaluation request is used. No retries occur.
A reservation is saved before each request, so interrupted cases consume their
budget rather than being silently retried on resume.

The private checkpoint lives at `backend/data/evaluation/phase8-smoke.json`
(ignored by Git). It contains case IDs, scores/error codes, policy snapshots,
resource/dataset hashes, and reports; it omits source text and credentials.
Re-running the same completed checkpoint makes no additional provider requests.
Dataset, resource, or policy changes require a deliberate new checkpoint.
Do not delete a checkpoint merely to repeat paid calls. A sibling `.lock` file
prevents concurrent runners; after a crash, verify no runner is active before
removing a stale lock manually.

The eight approved requests have already been used during this implementation.
Do not run other live tests as part of routine verification. A larger, annotated
benchmark requires a separately agreed spending budget.

## Security and operations

- Authentication, current database roles, private read scopes, cookie sessions,
  exact Origin checks, and review concurrency remain in force.
- Durable authenticated usage limits share existing attempt storage: 20 text/image
  requests per user per rolling minute, three new rewrite attempts per user per
  rolling 15 minutes. Idempotent rewrite replay does not consume another slot.
  Provider quotas remain independent; an Azure 429 does not trigger a retry.
- Raw bodies have a ten-second read deadline and existing byte limits. Image
  decoding allows one worker, waits at most one second for a slot, and rejects
  over 16 million pixels before decode, in addition to PNG/JPEG, byte, animation,
  and per-dimension checks. Images are sanitized and remain private.
- API responses retain `no-store`; browser responses add anti-sniffing/framing,
  referrer, permissions, and limited CSP protections. The CSP covers framing,
  objects, and base URLs; it is not a nonce-based script policy or a guarantee
  against all XSS. React escaping remains essential for untrusted text.
- Do not log raw submissions, context, comments, credentials, session tokens, or
  provider error bodies. Private reports, cookie fixtures, uploads, and database
  backups remain outside Git. Production HTTPS deployment remains a later task.

Revision `20261211_0007` adds policy rules and optional evidence/feedback fields.
Old fields and rows are preserved. Downgrade refuses if Phase 8 evidence exists;
restore a matching verified database/code/upload backup instead of deleting it.
The original application processes need restarting to load Phase 8 code and the
new private shield setting. Stop the old frontend before building its `.next`
directory; use the existing README run commands. No accounts or passwords were
added to the real database, and the first administrator still needs the documented
interactive bootstrap when none exists.
