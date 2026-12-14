# Wayne State Course Forum

CSC 4110 Software Engineering, Section 005, Wayne State University, Fall 2026

**Project status:** Sprint 3 complete (final review, December 2026)

**Live site:** https://wsu-4110.github.io/Wayne-State-Course-Forum/frontend/pages/index.html

## Project overview

The Wayne State Course Forum is a web application that helps Wayne State University students learn about and share their class experiences. Instead of checking the course catalog, RateMyProfessor, and Reddit separately, students can look up a specific Wayne State course and find student discussions about it in one place. Posts are about the course (workload, tips, what to expect), not about calling out professors.

## Purpose

- Make it easier to find information and student perspectives about Wayne State courses.
- Let students share advice about course workload, preparation, studying, and expectations.
- Build a searchable, student-centered course discussion community.

## Features

**Done (Sprints 1 and 2)**

- **Home page:** Wayne State landing page with a campus slideshow, navigation to every page, and university news and events.
- **Course search:** search real Wayne State courses by subject and course number, with a list of recently active courses.
- **Course validation:** the backend checks whether a course exists using saved course records in the Neon database. When needed, it gets the course information from the official Wayne State course bulletin website.
- **Course pages:** every course has its own page with the course information and its discussion posts. A "course not found" message shows when the course does not exist.
- **Accounts:** sign up with a Wayne State email, verify the email with a code, log in, and log out. The same header on every page shows "Log in / Sign up" or the user's name and "Log out".
- **Posts:** logged-in users can create posts on a course page with a title, a tag, and their experience. Users can edit and delete their own posts. Guests can read but cannot post.
- **Comments:** users can comment on posts.
- **Profiles:** each user has a profile page and can manage their bio, privacy settings, and course enrollments.

**Done (Sprint 3)**

- **Reporting:** logged-in users can report a post with a reason. A user cannot report the same post twice.
- **Administrators:** admin roles and an admin dashboard to review reports, dismiss them, and hide or restore posts.
- **AI-assisted moderation:** reported posts are checked by the OpenAI Moderation API, and the result is shown to admins as a suggestion. Admins make the final decision.
- **Course page states:** clear loading, empty, error and "course not found" states on the course page, and a layout that works on phones.
- **Testing and CI:** Jest unit tests from every member in `backend/tests/`, run automatically by GitHub Actions on every pull request.

**Not finished / moved to the backlog**

- Filter, sort and categorize posts
- Rating course difficulty (in progress)
- Limiting graduate-level course posts to students in that major (in progress)

## Technology stack

| Part | Technology | Hosted on |
|------|-----------|-----------|
| Frontend | HTML, CSS, JavaScript | GitHub Pages |
| Backend | Node.js, Express.js | Render |
| Database | PostgreSQL | Neon |
| Email codes | Brevo API | |
| Unit testing | Jest | |
| Version control | Git and GitHub | |

## Project structure

```
backend/          Express server (server.js), API routes, database connection
  routes/         auth.js, courses.js, posts.js, profile.js
database/         SQL files that create the tables
docs/             Diagrams (UML, activity, use case) and sprint documents
frontend/
  pages/          HTML pages (index, search, course, login, signup, profile, ...)
  css/            style.css, shared by all pages
  js/             JavaScript for each page
installation.md   How to set up and run the project
```

## API overview

All routes start with `https://wayne-state-course-forum.onrender.com/api`.

| Area | Routes |
|------|--------|
| Accounts | `POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/verify-email`, `POST /auth/resend-verification` |
| Courses | `GET /courses/subjects`, `GET /courses/validate`, `GET /courses/:code` |
| Posts | `GET /posts`, `POST /posts`, `PATCH /posts/:id`, `DELETE /posts/:id`, `GET /recent-courses` |
| Comments | `GET /posts/:id/comments`, `POST /posts/:id/comments` |
| Profile | `GET /profile/manage`, `PUT /profile/manage`, `GET`/`POST /profile/manage/enrollments`, `DELETE /profile/manage/enrollments/:enrollmentId` |

## Installation

See [installation.md](installation.md) for the full steps. Short version:

```bash
git clone https://github.com/WSU-4110/Wayne-State-Course-Forum.git
cd Wayne-State-Course-Forum/backend
npm install
# create backend/.env (see installation.md)
npm start
```

Then open `frontend/pages/index.html` with VS Code Live Server.

## Testing

The team uses **Jest** for unit tests. Every member's tests are on `main` in `backend/tests/`, and one command runs them all:

```bash
cd backend
npm install
npm test
```

GitHub Actions runs the same tests on every pull request and every push to `main` (`.github/workflows/ci.yml`). More details are in [installation.md](installation.md#7-run-the-unit-tests-jest).

## Deployment

- **Frontend:** https://wsu-4110.github.io/Wayne-State-Course-Forum/frontend/pages/index.html
- **Backend:** https://wayne-state-course-forum.onrender.com/
- **Source code:** https://github.com/WSU-4110/Wayne-State-Course-Forum

## Contributors

| Name | GitHub | Main role |
|------|--------|-----------|
| Nickolas Yang | [@NNY-LL](https://github.com/NNY-LL) | Course data, search, validation, and web scraper. Team organizer. |
| Kayla Havey | [@kaylahav05](https://github.com/kaylahav05) | User accounts, email verification, profiles, moderation. Meeting notes. |
| Amarda Brace | [@amardab](https://github.com/amardab) | Database design and schema, homepage and search page redesign. |
| Ronald Lico | [@Shammycoop](https://github.com/Shammycoop) | Frontend and backend integration, posting, editing, deleting, comments. |
| Elyas Almekhlafi | [@ElyasAlmekhlafi](https://github.com/ElyasAlmekhlafi) | Visual design: page layout, navigation, course page template, shared header and CSS. |
