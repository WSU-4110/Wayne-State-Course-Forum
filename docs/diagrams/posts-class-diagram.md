# Class Diagram — Post Management, Sorting, Categorization & Reporting

# Description - This class diagram represents the post creation, editing, sorting, tag categorization, commenting, and post reporting components of the Wayne State Course Forum.

```mermaid
classDiagram
    class CoursePageUI {
        <<frontend/pages/course.html & frontend/js/course.js>>
        +string currentSort
        +string selectedCategory
        +string[] selectedTags
        +loadCoursePosts(courseCode)
        +sortPosts(sortBy)
        +filterByTags(tags)
        +renderPostList(posts)
        +submitNewPost(formData)
        +submitPostEdit(postId, formData)
        +submitPostReport(postId, reason)
    }

    class PostsRouter {
        <<backend/routes/posts.js>>
        +string[] ALLOWED_TAGS
        +getPostsByCourse(req, res)
        +createPost(req, res)
        +updatePost(req, res)
        +deletePost(req, res)
        +reportPost(req, res)
        +getPostComments(req, res)
        +createComment(req, res)
    }

    class Post {
        <<PostgreSQL: posts>>
        +int id
        +string course_code
        +int user_id
        +string title
        +string body
        +string category
        +string[] tags
        +int comment_count
        +timestamp created_at
        +timestamp updated_at
    }

    class PostReport {
        <<PostgreSQL: post_reports>>
        +int id
        +int post_id
        +int reporter_id
        +string reason
        +string status
        +timestamp created_at
    }

    class PostComment {
        <<PostgreSQL: comments>>
        +int id
        +int post_id
        +int user_id
        +string content
        +timestamp created_at
    }

    class DatabasePool {
        <<backend/db.js>>
        +query(sql, params)
    }

    CoursePageUI --> PostsRouter : HTTP REST (/api/posts)
    PostsRouter --> DatabasePool : executes SQL queries
    PostsRouter ..> Post : creates / reads / updates / deletes
    PostsRouter ..> PostReport : creates report
    PostsRouter ..> PostComment : creates / reads comments
    Post "1" -- "0..*" PostReport : reported via
    Post "1" -- "0..*" PostComment : has comments
```