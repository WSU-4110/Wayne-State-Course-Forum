# Class Diagram: Major Validation

Author: Nickolas Yang  
Sprint 3

```mermaid
classDiagram
    direction TB

    class AuthRoutes {
        <<router>>
        +signup()
    }

    class ProfileRoutes {
        <<router>>
        +updateProfile()
    }

    class PostRoutes {
        <<router>>
        +createPost()
    }

    class MajorValidator {
        <<module>>
        -programs : Map
        -majorCodes : Map
        -lastUpdated : number
        -majorCodesLastUpdated : number
        -CACHE_DURATION : number
        +normalizeMajor(major)
        -getPrograms()
        +validateMajor(major)
        +getMajorCode(major)
    }

    class WSUBulletin {
        <<external>>
        +Academic Programs
        +Academic Curricula
    }

    class Database {
        <<PostgreSQL>>
        +query()
        +users
    }

    AuthRoutes ..> MajorValidator : validates major
    ProfileRoutes ..> MajorValidator : validates major
    PostRoutes ..> MajorValidator : retrieves major code
    PostRoutes ..> Database : retrieves user major
    MajorValidator ..> WSUBulletin : retrieves academic data
```

## Description

MajorValidator retrieves academic program information from the Wayne State Bulletin and caches it for 24 hours.

Registration and profile updates use major validation to prevent users from entering nonexistent majors.

Post creation uses major abbreviation detection to prevent students from posting in graduate-level courses (numbered 6000 and above) outside their major.

The diagram represents JavaScript modules and Express route handlers as conceptual classes.
