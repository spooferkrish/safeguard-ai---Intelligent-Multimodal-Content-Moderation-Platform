# PHASE 7 – HUMAN-IN-THE-LOOP MODERATION AND ADMIN DASHBOARD

Implement the complete human moderation workflow.

## 1. Moderator review queue

Create a queue containing submissions requiring human review.

Display:
- Submission ID.
- Content type.
- User.
- Detected categories.
- Severity levels.
- Submission date.
- Current status.
- Priority.

Provide filtering and sorting.

## 2. Review details   

When a moderator opens a submission, display:

- Original text or image.
- AI moderation results.
- Category severity.
- Policy decision.
- AI rewrite, if available. 
- Previous review actions.
- Audit history.

## 3. Moderator actions

Implement:

- Approve.
- Reject.
- Escalate.
- Request additional review.

Require comments where appropriate.

Store every decision in SQLite.

## 4. Admin dashboard

Create a professional dashboard with:

- Total submissions.
- Approved submissions.
- Rejected submissions.
- Pending reviews.
- High-risk submissions.
- Moderation trends.
- Category distribution.
- Recent moderator activities.

## 5. Analytics

Implement:

GET /api/v1/analytics/overview

GET /api/v1/analytics/trends

GET /api/v1/analytics/categories

GET /api/v1/analytics/moderators

Use real aggregated database data.

Do not use hardcoded values.

## 6. Audit logging

Track:
- User login activity.
- Submission creation.
- Moderation decisions.
- Rewrite requests.
- Moderator actions.
- Policy changes.
- Administrative actions.

Make audit records protected against ordinary user.modification.

## 7. Verification 

Test the entire workflow from submission to final moderation decision.

Verify permissions, database persistence, analytics accuracy, and audit logging.

Update the project documentation.



