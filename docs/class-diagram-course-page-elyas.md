# Class diagram: course forum page (Elyas)

Part of the system: the course forum page (`frontend/pages/course.html`) and the
Facade that loads its data (`frontend/js/courseForumFacade.js`).
Tests for these classes: `backend/tests/` (run `npm test` inside `backend/`).

Design pattern: **Facade**. The page talks to one class, `CourseForumFacade`.
The facade hides the two services and the server links behind two simple methods.

```mermaid
classDiagram
    direction LR

    class CoursePage {
        <<page>>
        +courseCode : string
        +state : loading, posts, empty, error, notFound
    }

    class CourseForumFacade {
        <<Facade>>
        -courseService : CourseService
        -postService : PostService
        +loadCoursePage(courseCode) Promise~object~
        +addPost(courseCode, title, tag, content) Promise~Post[]~
    }

    class CourseService {
        +isValidCourseCode(courseCode) boolean
        +getCourse(courseCode) Promise~Course~
    }

    class PostService {
        +getPosts(courseCode) Promise~Post[]~
        +createPost(courseCode, title, tag, content) Promise~Post~
    }

    class Course {
        +course_code : string
        +course_name : string
    }

    class Post {
        +post_id : int
        +title : string
        +tag : string
        +content : string
        +author_email : string
        +created_at : date
    }

    class BackendAPI {
        <<external>>
        +getCourse(code) GET /api/courses/code
        +getPosts(code) GET /api/posts
        +createPost(post) POST /api/posts
    }

    CoursePage ..> CourseForumFacade : uses
    CourseForumFacade *-- CourseService : owns
    CourseForumFacade *-- PostService : owns
    CourseService ..> BackendAPI : fetch
    PostService ..> BackendAPI : fetch
    CourseService ..> Course : returns
    PostService ..> Post : returns
```

## How to read it

- `*--` (filled diamond) = composition: the facade creates and owns one
  `CourseService` and one `PostService` in its constructor.
- `..>` (dashed arrow) = depends on / uses.
- `+` = public, `-` = private (by convention).
- `CoursePage` is the page itself. `state` lists the five things a visitor can
  see: loading, posts, empty, error and not found (Sprint 3 work, styled in
  `frontend/css/style.css`).
- Honest status: the facade classes are finished and unit tested, but
  `frontend/js/course.js` still calls `fetch` directly. Switching course.js over
  to the facade is the next step; it waits until the open AI moderation PR
  (which rewrites course.js) is merged, so the two don't conflict.
