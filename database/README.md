# Database

PostgreSQL database files for the WSU Course Forum project.

## Database Files

- `schema.sql`: Contains the main database structure for users,
  courses, posts, comments, and email verification.
- `email_verification.sql`: Supports user email verification.
- `profile.sql`: Supports student profiles, privacy settings,
  and course enrollments.
- `sprint3_admin_reporting.sql`: Adds administrator roles,
  post visibility, and report management functionality.
- `ai_moderation.sql`: Adds AI moderation results and content
  version tracking for reported posts.

## Database Setup

For a new database, execute the following files in order:

1. schema.sql
2. profile.sql
3. sprint3_admin_reporting.sql
4. ai_moderation.sql

Email verification is already included in schema.sql.

For an existing database with Sprint 2 functionality,
execute sprint3_admin_reporting.sql once to add the
Sprint 3 features, followed by ai_moderation.sql.

For an existing database with Sprint 3 administrator
and reporting functionality, execute ai_moderation.sql
once to add AI moderation support.

Do not recreate existing tables or delete existing data.
Do not execute migrations that have already been applied.

## Sprint 3 - Administrator Roles and Reporting

### Administrator Roles

The users table includes a role column with two possible values:

- user: Regular registered user.
- admin: Administrator with moderation permissions.

All newly registered users receive the user role by default.
Administrator permissions must be assigned by an authorized
database administrator.

### Post Visibility

The posts table includes an is_hidden column.

- FALSE: The post is visible.
- TRUE: The post is hidden by an administrator.

Hidden posts remain stored in the database and can be restored.
Hidden posts and their associated comments are excluded from
regular course discussions and student profile histories.

### Reports

The reports table stores reports submitted against posts.

The table includes:

- report_id: Unique report identifier.
- post_id: Identifier of the reported post.
- reported_by: User who submitted the report.
- reason: Reason for reporting the post.
- status: Current report status.
- created_at: Report submission timestamp.
- reviewed_by: Administrator who reviewed the report.
- reviewed_at: Report review timestamp.

### Report Statuses

- pending: Report is waiting for administrator review.
- dismissed: Report was reviewed and dismissed.
- resolved: Report was addressed by hiding the reported post.

### Administrator Actions

Administrators can:

- View submitted reports.
- Dismiss pending reports.
- Hide reported posts.
- Restore hidden posts.
- Run AI moderation on reported posts.
- Review AI moderation results.

Hiding a post resolves its pending reports.
Restoring a post does not reopen previously resolved reports.

Administrator actions require authentication and
administrator authorization.

## AI Moderation

AI moderation assists administrators in identifying
potentially harmful or inappropriate content in reported posts.

The application uses the OpenAI Moderation API with the
omni-moderation-latest model to analyze reported post
titles and content.

AI moderation supports administrator decisions but does
not replace human review.

### AI Moderation Database Fields

The ai_moderation.sql migration adds the following
columns to the reports table:

- ai_status: Current status of the AI moderation analysis.
- ai_flagged: Indicates whether potentially harmful
  content was identified.
- ai_categories: Stores moderation category results
  in JSONB format.
- ai_category_scores: Stores moderation category scores
  in JSONB format.
- ai_model: Identifies the AI moderation model used.
- ai_analyzed_at: Timestamp of the completed AI analysis.
- ai_content_version: Identifies the version of the post
  analyzed by the AI moderation service.

The migration also adds the content_version column
to the posts table.

### AI Moderation Statuses

- pending: AI analysis has not been completed or the
  previous analysis became outdated.
- completed: AI analysis was successfully completed.
- failed: AI analysis could not be completed.

AI moderation statuses are independent of administrator
report statuses.

An AI moderation failure does not delete the original
report or prevent an administrator from reviewing it.

### Automatic AI Moderation

When a registered user reports a post:

1. The system verifies that the user is authenticated.
2. The system verifies that the reported post is available.
3. Duplicate pending reports from the same user are prevented.
4. The report is saved in the database.
5. The post title and content are submitted for AI moderation.
6. AI moderation results are stored if the analyzed content
   version still matches the current post version.
7. The administrator can review the report and its AI results
   through the administrator dashboard.

If the AI service is unavailable, the original report
remains stored in the database.

### Manual AI Moderation

Administrators can manually run AI moderation from the
administrator dashboard.

This functionality allows administrators to:

- Retry unsuccessful AI moderation requests.
- Analyze posts that have been edited.
- Review moderation categories and category scores.
- Reanalyze reported content when necessary.

If a retry fails, an existing valid AI moderation result
for the current content version is preserved.

### Content Version Tracking

Each new post starts with a content_version value of 1.

When a student changes the title or content of a post:

- The content version increases by one.
- Previous AI moderation results are cleared.
- The AI moderation status returns to pending.
- The original reports and administrator decisions are preserved.

Changing only the post tag does not increase the
content version or invalidate existing AI results.

Before saving AI moderation results, the backend verifies
that the analyzed content version matches the current
post content version.

Database transactions and row locking are used to prevent
outdated AI moderation results from being saved when
posts are edited during analysis.

### Human Review and Privacy

AI moderation results are recommendations for administrators.

The AI moderation service does not automatically:

- Hide posts.
- Delete posts.
- Dismiss reports.
- Suspend user accounts.

Administrators remain responsible for final moderation
decisions.

AI moderation category scores should not be interpreted
as guaranteed probabilities or proof of misconduct.

Only the reported post title and content are submitted
to the AI moderation service. User account credentials,
email addresses, and report reasons are not included
as separate API request fields.

Users may include personal information within post content.
The project team should review privacy requirements before
enabling AI moderation for real student content.

## Environment Configuration

The backend requires the following environment variable
to access the AI moderation service:

OPENAI_API_KEY

The API key must be configured securely in the backend
environment for local development and in the Render
environment variables for deployment.

The API key should have only the permissions necessary
to access the moderation endpoint.

The API key must never be:

- Hardcoded in source code.
- Included in frontend JavaScript.
- Committed to GitHub.
- Shared publicly.

If the API key is missing or the AI service is unavailable,
reports remain stored and can still be reviewed manually
by administrators.

## Database Hosting

The project uses Neon PostgreSQL for cloud database hosting.

Database migrations should be tested in a separate Neon
branch before being applied to the shared project database.

The AI moderation migration must be applied before
deploying the updated backend.

Database credentials and API keys must not be committed
to GitHub.
