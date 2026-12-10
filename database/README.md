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

## Database Setup

For a new database, execute the following files in order:

1. schema.sql
2. profile.sql
3. sprint3_admin_reporting.sql

Email verification is already included in schema.sql.

For an existing database with Sprint 2 functionality,
execute sprint3_admin_reporting.sql once to add the
Sprint 3 features.

Do not recreate existing tables or delete existing data.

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

Hiding a post resolves its pending reports.
Restoring a post does not reopen previously resolved reports.

Administrator actions require authentication and
administrator authorization.

## Database Hosting

The project uses Neon PostgreSQL for cloud database hosting.

Database migrations should be tested in a separate Neon
branch before being applied to the shared project database.

Database credentials must not be committed to GitHub.
