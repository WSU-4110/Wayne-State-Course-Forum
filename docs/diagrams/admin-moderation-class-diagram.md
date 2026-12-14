# UML Class Diagram - Administrator and AI Moderation

**Project:** Wayne State Course Forum
**Sprint:** Sprint 3
**Author:** Amarda Brace

## Overview

This class diagram represents the database management, administrator
authorization, report management, and AI-assisted content moderation
components of the Wayne State Course Forum.

The diagram illustrates the relationships between database entities,
backend Express routers, administrator middleware, the AI moderation
service, and the administrator dashboard.

JavaScript modules and Express routers are represented using UML
stereotypes rather than traditional object-oriented classes.

## Class Diagram

```mermaid
classDiagram
    direction TB

    class User {
        <<DatabaseEntity>>
        +int user_id
        +string email
        +string password_hash
        +string role
        +boolean email_verified
    }

    class Post {
        <<DatabaseEntity>>
        +int post_id
        +int user_id
        +int course_id
        +string title
        +string content
        +string tag
        +boolean is_hidden
        +int content_version
    }

    class Report {
        <<DatabaseEntity>>
        +int report_id
        +int post_id
        +int reported_by
        +string reason
        +string status
        +datetime created_at
        +int reviewed_by
        +datetime reviewed_at
        +string ai_status
        +boolean ai_flagged
        +JSON ai_categories
        +JSON ai_category_scores
        +string ai_model
        +datetime ai_analyzed_at
        +int ai_content_version
    }

    class AdminDashboard {
        <<Module>>
        +verifyAdmin()
        +loadReports()
        +updateStatistics()
        +renderAIResults(report)
        +getFilteredReports()
        +renderReports()
        +performAction(action, reportId, postId)
    }

    class AuthController {
        <<ExpressRouter>>
        +POST /login
        +GET /me
        +POST /logout
    }

    class AdminController {
        <<ExpressRouter>>
        +GET /reports
        +POST /reports/:reportId/moderate
        +PATCH /reports/:reportId/dismiss
        +PATCH /posts/:postId/hide
        +PATCH /posts/:postId/restore
    }

    class PostController {
        <<ExpressRouter>>
        +GET /posts
        +POST /posts
        +PATCH /posts/:id
        +DELETE /posts/:id
        +POST /posts/:id/report
        -saveModerationResult(post, reportId, moderation)
    }

    class AdminMiddleware {
        <<Module>>
        +requireAdmin(req, res, next)
    }

    class AIModerationService {
        <<Module>>
        +moderatePost(title, content)
    }

    class OpenAIModerationAPI {
        <<ExternalService>>
    }

    class Database {
        <<SharedConnectionPool>>
        +query(sql, parameters)
        +connect()
    }

    User "1" -- "0..*" Post : writes
    User "1" -- "0..*" Report : submits
    User "0..1" -- "0..*" Report : reviews
    Post "1" *-- "0..*" Report : contains

    AdminDashboard ..> AuthController : verifies session
    AdminDashboard ..> AdminController : requests actions

    AdminController ..> AdminMiddleware : authorizes
    AdminController ..> AIModerationService : manual analysis
    PostController ..> AIModerationService : automatic analysis

    AIModerationService ..> OpenAIModerationAPI : analyzes content

    AuthController ..> Database : uses
    AdminMiddleware ..> Database : checks role
    AdminController ..> Database : manages reports
    PostController ..> Database : manages posts

    Database ..> User : accesses
    Database ..> Post : accesses
    Database ..> Report : accesses
```

## Component Responsibilities

| Component | Responsibility |
|---|---|
| User | Stores user information and administrator roles. |
| Post | Stores discussion content, visibility, and content versions. |
| Report | Stores user reports, review status, and AI moderation results. |
| AdminDashboard | Displays reports and supports administrator actions. |
| AuthController | Handles authentication and user sessions. |
| AdminController | Manages reports and administrator moderation actions. |
| PostController | Handles posts, report submission, and automatic AI moderation. |
| AdminMiddleware | Restricts access to verified administrators. |
| AIModerationService | Sends reported content for analysis and processes the results. |
| OpenAIModerationAPI | Provides external content moderation analysis. |
| Database | Provides a shared PostgreSQL connection pool. |

## Source Code References

- `backend/db.js`
- `backend/routes/auth.js`
- `backend/routes/admin.js`
- `backend/routes/posts.js`
- `backend/middleware/requireAdmin.js`
- `backend/services/aiModeration.js`
- `database/schema.sql`
- `database/sprint3_admin_reporting.sql`
- `database/ai_moderation.sql`
- `frontend/js/admin.js`
- `frontend/pages/admin.html`

## Design Decisions

- Administrator permissions are determined by the user's role.
- Only verified administrators can access moderation endpoints.
- AI moderation is performed automatically when a report is submitted
  and can also be requested manually by an administrator.
- AI moderation results assist administrators without automatically
  hiding reported content.
- Content version tracking prevents outdated AI moderation results
  from being applied to edited posts.
- Database connections are managed through a shared PostgreSQL pool.
- Hiding a post resolves its pending reports.
- Restoring a post makes it visible without reopening resolved reports.

## Related Pull Requests

- [PR #68 - Administrator Roles, Reporting Schema and Moderation Actions](https://github.com/WSU-4110/Wayne-State-Course-Forum/pull/68)
- [PR #70 - AI-Assisted Content Moderation](https://github.com/WSU-4110/Wayne-State-Course-Forum/pull/70)
