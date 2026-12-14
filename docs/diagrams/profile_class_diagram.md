# Student Profile Class Diagram

## Overview

This diagram represents the student profile subsystem, including public profile viewing, profile management, course enrollment management, privacy settings, and the Decorator design pattern.

## Class Diagram

```mermaid
classDiagram
    direction TB

    class ProfileFrontend {
        <<Module>>
        -string API_URL
        +loadProfile(userId)
        +displayBasicInfo(profile)
        +displayPosts(posts)
        +displayCourses(courses, container)
        +displayEnrollments(enrollments)
        +setupEnrollmentToggle()
        +checkProfileOwner(profileUserId)
    }

    class ManageProfile {
        <<Module>>
        -string API_URL
        -HTMLElement profileForm
        -HTMLElement addEnrollmentBtn
        -HTMLElement cancelEnrollmentBtn
        -HTMLElement enrollmentForm
        +loadProfileSettings()
        +saveProfileSettings(event)
        +loadEnrollments()
        +saveEnrollment(event)
        +removeEnrollment(enrollmentId)
    }

    class ProfileRouter {
        <<ExpressRouter>>
        -Router router
        -Pool pool
        +GET /manage
        +PUT /manage
        +GET /manage/enrollments
        +POST /manage/enrollments
        +DELETE /manage/enrollments/:enrollmentId
        +GET /:userId
    }

    class ProfileDecorator {
        <<Module>>
        +createBasicStudentProfile(user) Object
        +addPosts(profile, posts) Object
        +addComments(profile, comments) Object
        +addEnrollments(profile, enrollments) Object
    }

    class StudentProfile {
        <<DataObject>>
        +int userId
        +string email
        +string major
        +string year
        +string bio
        +Array posts
        +Array comments
        +Array enrollments
    }

    class User {
        <<DatabaseEntity>>
        +int user_id
        +string email
        +string major
        +string year
        +string bio
        +boolean show_posts
        +boolean show_enrollments
    }

    class Enrollment {
        <<DatabaseEntity>>
        +int enrollment_id
        +int user_id
        +int course_id
        +string semester
        +int year
        +string status
    }

    class Course {
        <<DatabaseEntity>>
        +int course_id
        +string subject
        +string course_number
        +string course_name
    }

    class Post {
        <<DatabaseEntity>>
        +int post_id
        +int user_id
        +int course_id
        +string title
        +string content
        +string tag
        +datetime created_at
        +boolean is_hidden
    }

    class Comment {
        <<DatabaseEntity>>
        +int comment_id
        +int post_id
        +int user_id
        +string content
        +datetime created_at
    }

    class AuthAPI {
        <<API>>
        +GET /api/auth/me
    }

    class CourseAPI {
        <<API>>
        +GET /api/courses/validate
        +GET /api/courses/:courseCode
    }

    class ValidateMajor {
        <<Module>>
        +validateMajor(major)
    }

    ProfileFrontend ..> ProfileRouter : retrieves profile
    ProfileFrontend ..> AuthAPI : checks ownership
    ProfileFrontend ..> StudentProfile : displays

    ManageProfile ..> ProfileRouter : manages profile and enrollments
    ManageProfile ..> CourseAPI : validates courses

    ProfileRouter ..> ProfileDecorator : builds profile
    ProfileRouter ..> ValidateMajor : validates major
    ProfileRouter ..> User : retrieves and updates
    ProfileRouter ..> Enrollment : manages
    ProfileRouter ..> Course : queries
    ProfileRouter ..> Post : retrieves
    ProfileRouter ..> Comment : retrieves

    ProfileDecorator ..> StudentProfile : creates and decorates
    ProfileDecorator ..> User : uses basic information

    User "1" -- "0..*" Enrollment : has
    Course "1" -- "0..*" Enrollment : referenced by
    User "1" -- "0..*" Post : writes
    User "1" -- "0..*" Comment : writes
    Post "1" -- "0..*" Comment : contains
    Course "0..1" -- "0..*" Post : categorizes
```

## Design Pattern

The profile subsystem implements a functional variation of the Decorator design pattern. The createBasicStudentProfile function creates a basic profile object containing student information. The addPosts, addComments, and addEnrollments functions extend the profile by returning new objects containing additional information without modifying the original object.

The backend profile router determines which information is included based on profile ownership and the student's privacy settings.
