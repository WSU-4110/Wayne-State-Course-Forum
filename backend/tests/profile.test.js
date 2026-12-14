/**
 * @jest-environment jsdom
 */

const {
    loadProfile,
    displayBasicInfo,
    displayPosts,
    displayCourses,
    displayEnrollments,
    setupEnrollmentToggle
} = require("../../frontend/js/profile");

describe("loadProfile", () => {

    const originalFetch = global.fetch;

    beforeEach(() => {
        global.fetch = jest.fn();
    });

    
    test("returns profile when API request is successful", async () => {
      
        const profile = {
            email: "student@wayne.edu",
            major: "Computer Science",
            year: "Senior",
            bio: "I am a student."
        };

        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({ profile: profile })
        });

        const result = await loadProfile(1);

        expect(result).toEqual(profile);
    });

    test("sends request to the correct API URL", async () => {

        const userId = 5;

        global.fetch.mockResolvedValue({
            ok: true,
            json: async () => ({ profile: {} })
        });

        await loadProfile(userId);

        expect(global.fetch).toHaveBeenCalledWith(
            "https://wayne-state-course-forum.onrender.com/api/profile/5",
            {
                credentials: "include"
            }
        );
    });

    test("throws an error when API request is unsuccessful", async () => {

        global.fetch.mockResolvedValue({
            ok: false,
            status: 404
        });

        await expect(loadProfile(1))
            .rejects.toThrow("Could not retrieve profile.");
    });

    afterEach(() => {
        global.fetch = originalFetch;
    });
})

describe("displayBasicInfo", () =>{

    beforeEach(() => {
        document.body.innerHTML = `
            <div id="profileEmail"></div>
            <div id="major"></div>
            <div id="year"></div>
            <div id="studentBio"></div>
        `;
    });

    test("displays all provided profile information", () => {
        
        const profile = {
            email: "student@wayne.edu",
            major: "Computer Science",
            year: "Senior",
            bio: "I am a student."
        };
        displayBasicInfo(profile);

        expect(document.getElementById("profileEmail").textContent)
            .toBe("student@wayne.edu");

        expect(document.getElementById("major").textContent)
            .toBe("Computer Science");

        expect(document.getElementById("year").textContent)
            .toBe("Senior");

        expect(document.getElementById("studentBio").textContent)
            .toBe("I am a student.");
    });

    test("displays default text when major is missing", () => {

        const profile = {
            email: "student@wayne.edu",
            major: "",
            year: "Senior",
            bio: "I am a student."
        };
        displayBasicInfo(profile);

        expect(document.getElementById("major").textContent)
            .toBe("Not provided");
    });

    test("displays default text when year is missing", () => {

        const profile = {
            email: "student@wayne.edu",
            major: "Computer Science",
            year: "",
            bio: "I am a student."
        };
        displayBasicInfo(profile);

        expect(document.getElementById("year").textContent)
            .toBe("Not provided");
    });

    test("displays default text when bio is missing", () => {
      
        const profile = {
            email: "student@wayne.edu",
            major: "Computer Science",
            year: "Senior",
            bio: ""
        };
        displayBasicInfo(profile);

        expect(document.getElementById("studentBio").textContent)
            .toBe("This student has not added a bio yet.");
    });

    test("displays default text for empty profile fields", () => {
    
        const profile = {
            email: "student@wayne.edu",
            major: "",
            year: "",
            bio: ""
        };
        displayBasicInfo(profile);

        expect(document.getElementById("profileEmail").textContent)
            .toBe("student@wayne.edu");

        expect(document.getElementById("major").textContent)
            .toBe("Not provided");

        expect(document.getElementById("year").textContent)
            .toBe("Not provided");

        expect(document.getElementById("studentBio").textContent)
            .toBe("This student has not added a bio yet.");
    });
    
})

describe("displayPosts", () =>{
    beforeEach(() => {
        document.body.innerHTML = `
            <ul id="postList"></ul>
        `;
    });

    test("displays default message when there are no posts", () => {

        const posts = [];
        displayPosts(posts);

        expect(document.getElementById("postList").textContent)
            .toBe("This student has not made any posts yet.");
    });

    test("displays default message when posts is null or undefined", () => {
    
        const posts = null;

        displayPosts(posts);

        expect(document.getElementById("postList").textContent)
            .toBe("This student has not made any posts yet.");

        displayPosts(undefined);

        expect(document.getElementById("postList").textContent)
            .toBe("This student has not made any posts yet.");
    });

    test("display a single post correctly", () => {
       
        const posts = [
            {
                title: "Exam Preparation",
                content: "Does anyone want to study?",
                subject: "CSC",
                course_number: "4110",
                created_at: "2026-12-01T12:00:00",
                tag: "Question"
            }
        ];
        displayPosts(posts);
        const postList = document.getElementById("postList");

        expect(postList.children.length).toBe(1);

        expect(postList.querySelector("h3").textContent)
            .toBe("Exam Preparation");

        expect(postList.querySelector("p").textContent)
            .toBe("Does anyone want to study?");

        expect(postList.textContent).toContain("CSC 4110");
        expect(postList.textContent).toContain("Dec 1, 2026");
        expect(postList.textContent).toContain("Question");
    });

    test("displays multiple posts correctly", () => {
        
        const posts = [
            {
                title: "Exam Preparation",
                content: "Does anyone want to study?",
                subject: "CSC",
                course_number: "4110",
                created_at: "2026-12-01T12:00:00",
                tag: "Question"
            },
            {
                title: "Final Project",
                content: "The project is due next week.",
                subject: "CSC",
                course_number: "4500",
                created_at: "2026-12-02T12:00:00",
                tag: "Discussion"
            }
        ];
        displayPosts(posts);

        const postList = document.getElementById("postList");
        const postItems = postList.querySelectorAll(".profile-post");

        expect(postItems.length).toBe(2);

        expect(postItems[0].querySelector("h3").textContent)
            .toBe("Exam Preparation");

        expect(postItems[1].querySelector("h3").textContent)
            .toBe("Final Project");

        expect(postItems[0].textContent).toContain("CSC 4110");
        expect(postItems[1].textContent).toContain("CSC 4500");
    });

    test("displays default text when course info is missing", () => {
       
        const posts = [
            {
                title: "Study Group",
                content: "Does anyone want to study?",
                created_at: "2026-12-01T12:00:00",
                tag: "Question"
            }
        ];
        displayPosts(posts);

        expect(document.getElementById("postList").textContent)
            .toContain("General Discussion");
    });

    test("displays default text when category is missing", () => {
        
        const posts = [
            {
                title: "Exam Preparation",
                content: "Does anyone want to study?",
                subject: "CSC",
                course_number: "4110",
                created_at: "2026-12-01T12:00:00"
            }
        ];
        displayPosts(posts);

        expect(document.getElementById("postList").textContent)
            .toContain("Uncategorized");
    });

    test("displays default text when date is missing", () => {
 
        const posts = [
            {
                title: "Exam Preparation",
                content: "Does anyone want to study?",
                subject: "CSC",
                course_number: "4110",
                tag: "Question"
            }
        ];
        displayPosts(posts);

        expect(document.getElementById("postList").textContent)
            .toContain("Date unavailable");
    });

    test("clears previous posts before rendering", () => {
       
        const postList = document.getElementById("postList");

        postList.innerHTML = `
            <li class="profile-post">Old Post</li>
        `;
        const posts = [
            {
                title: "New Post",
                content: "This is a new post.",
                subject: "CSC",
                course_number: "4110",
                created_at: "2026-12-01T12:00:00",
                tag: "Discussion"
            }
        ];
        displayPosts(posts);

        expect(postList.children.length).toBe(1);
        expect(postList.textContent).not.toContain("Old Post");
        expect(postList.textContent).toContain("New Post");
    });
})

describe("displayCourses", () => {

    let container;

    beforeEach(() => {
        document.body.innerHTML = `
            <ul id="courseList"></ul>
        `;

        container = document.getElementById("courseList");
    });

    test("displays default message when there are no courses", () => {
        
        const courses = [];
        displayCourses(courses, container);

        expect(container.textContent)
            .toBe("No courses to display.");
    });

    test("displays a single course correctly", () => {
    
        const courses = [
            {
                subject: "CSC",
                course_number: "4110",
                course_name: "Software Engineering",
                semester: "Fall",
                year: 2026
            }
        ];
        displayCourses(courses, container);

        expect(container.children.length).toBe(1);

        expect(container.querySelector("strong").textContent)
            .toBe("CSC 4110");

        expect(container.querySelector("p").textContent)
            .toBe("Software Engineering — Fall 2026");

        expect(container.children[0].classList.contains("profile-course"))
            .toBe(true);
    });

    test("displays multiple courses correctly", () => {
        
        const courses = [
            {
                subject: "CSC",
                course_number: "4110",
                course_name: "Software Engineering",
                semester: "Fall",
                year: 2026
            },
            {
                subject: "CSC",
                course_number: "4500",
                course_name: "Theory of Computation",
                semester: "Winter",
                year: 2026
            }
        ];
        displayCourses(courses, container);

        const courseItems = container.querySelectorAll(".profile-course");

        expect(courseItems.length).toBe(2);

        expect(courseItems[0].querySelector("strong").textContent)
            .toBe("CSC 4110");

        expect(courseItems[0].querySelector("p").textContent)
            .toBe("Software Engineering — Fall 2026");

        expect(courseItems[1].querySelector("strong").textContent)
            .toBe("CSC 4500");

        expect(courseItems[1].querySelector("p").textContent)
            .toBe("Theory of Computation — Winter 2026");
    });

    test("clears the container before rendering", () => {
        
        container.innerHTML = `
            <li class="profile-course">Old Course</li>
        `;

        const courses = [
            {
                subject: "CSC",
                course_number: "4110",
                course_name: "Software Engineering",
                semester: "Fall",
                year: 2026
            }
        ];
        displayCourses(courses, container);

        expect(container.children.length).toBe(1);

        expect(container.textContent)
            .not.toContain("Old Course");

        expect(container.textContent)
            .toContain("CSC 4110");
    });

});

describe("displayEnrollments", () => {

    let currentList;
    let pastList;
    let toggleButton;

    beforeEach(() => {
        document.body.innerHTML = `
            <ul id="currentEnrollmentList"></ul>

            <div class="past-enrollments">
                <button id="togglePastEnrollments">
                    Show Past Enrollments
                </button>
                <ul id="pastEnrollmentList"></ul>
            </div>
        `;

        currentList = document.getElementById("currentEnrollmentList");
        pastList = document.getElementById("pastEnrollmentList");
        toggleButton = document.getElementById("togglePastEnrollments");
    });

    test("displays unavailable message when enrollments are not public", () => {
        
        const enrollments = null;

        displayEnrollments(enrollments);

        expect(currentList.textContent)
            .toBe("Enrollments are not publicly available.");
    });

    test("hides the past enrollments section when enrollments are not public", () => {
        
        const enrollments = null;

        displayEnrollments(enrollments);

        expect(toggleButton.closest(".past-enrollments").hidden)
            .toBe(true);
    });

    test("displays default messages when there are no enrollments", () => {
        
        const enrollments = [];
        displayEnrollments(enrollments);

        expect(currentList.textContent)
            .toBe("No courses to display.");

        expect(pastList.textContent)
            .toBe("No courses to display.");
    });

    test("puts current courses in the current list", () => {
    
        const enrollments = [
            {
                subject: "CSC",
                course_number: "4110",
                course_name: "Software Engineering",
                semester: "Fall",
                year: 2026,
                status: "Current"
            }
        ];
        displayEnrollments(enrollments);

        expect(currentList.children.length).toBe(1);
        expect(currentList.textContent)
            .toContain("CSC 4110");
        expect(pastList.textContent)
            .not.toContain("CSC 4110");
    });

    test("puts past courses in the past list", () => {
        
        const enrollments = [
            {
                subject: "CSC",
                course_number: "4500",
                course_name: "Theory of Computation",
                semester: "Winter",
                year: 2026,
                status: "Past"
            }
        ];
        displayEnrollments(enrollments);

        expect(pastList.children.length).toBe(1);
        expect(pastList.textContent)
            .toContain("CSC 4500");
        expect(currentList.textContent)
            .not.toContain("CSC 4500");
    });

    test("keeps the past list hidden by default", () => {
        
        const enrollments = [
            {
                subject: "CSC",
                course_number: "4500",
                course_name: "Theory of Computation",
                semester: "Winter",
                year: 2026,
                status: "Past"
            }
        ];
        displayEnrollments(enrollments);

        expect(pastList.hidden).toBe(true);
    });

    test("hides the toggle button when there are no past courses", () => {
    
        const enrollments = [
            {
                subject: "CSC",
                course_number: "4110",
                course_name: "Software Engineering",
                semester: "Fall",
                year: 2026,
                status: "Current"
            }
        ];
        displayEnrollments(enrollments);


        expect(toggleButton.hidden).toBe(true);
    });

    test("shows the toggle button when there are past courses", () => {
        
        toggleButton.hidden = true;
        const enrollments = [
            {
                subject: "CSC",
                course_number: "4500",
                course_name: "Theory of Computation",
                semester: "Winter",
                year: 2026,
                status: "Past"
            }
        ];
        displayEnrollments(enrollments);

        expect(toggleButton.hidden).toBe(false);
    });

    test("ignores enrollments with an unexpected status", () => {
        
        const enrollments = [
            {
                subject: "CSC",
                course_number: "4110",
                course_name: "Software Engineering",
                semester: "Fall",
                year: 2026,
                status: "Unknown"
            }
        ];
        displayEnrollments(enrollments);

        expect(currentList.children.length).toBe(0);
        expect(pastList.children.length).toBe(0);

        expect(currentList.textContent)
            .toBe("No courses to display.");

        expect(pastList.textContent)
            .toBe("No courses to display.");
    });

    test("clears both lists before rendering", () => {
      
        currentList.innerHTML = `
            <li>Old Current Course</li>
        `;

        pastList.innerHTML = `
            <li>Old Past Course</li>
        `;

        const enrollments = [
            {
                subject: "CSC",
                course_number: "4110",
                course_name: "Software Engineering",
                semester: "Fall",
                year: 2026,
                status: "Current"
            },
            {
                subject: "CSC",
                course_number: "4500",
                course_name: "Theory of Computation",
                semester: "Winter",
                year: 2026,
                status: "Past"
            }
        ];

        displayEnrollments(enrollments);

       
        expect(currentList.children.length).toBe(1);
        expect(pastList.children.length).toBe(1);

        expect(currentList.textContent)
            .not.toContain("Old Current Course");

        expect(pastList.textContent)
            .not.toContain("Old Past Course");

        expect(currentList.textContent)
            .toContain("CSC 4110");

        expect(pastList.textContent)
            .toContain("CSC 4500");
    });

});

describe("setupEnrollmentToggle", () => {

    let pastList;
    let toggleButton;

    beforeEach(() => {
        document.body.innerHTML = `
            <button id="togglePastEnrollments" aria-expanded="false">
                Show Past Enrollments
            </button>

            <ul id="pastEnrollmentList" hidden></ul>
        `;

        pastList = document.getElementById("pastEnrollmentList");
        toggleButton = document.getElementById("togglePastEnrollments");
    });

    test("shows past enrollments when the button is clicked", () => {
        setupEnrollmentToggle();
        toggleButton.click();

        expect(pastList.hidden).toBe(false);
    });

    test("hides past enrollments when the button is clicked twice", () => {
        setupEnrollmentToggle();

        toggleButton.click();
        toggleButton.click();

        expect(pastList.hidden).toBe(true);
    });

    test("updates the button text when toggled", () => {
        setupEnrollmentToggle();

        toggleButton.click();

        expect(toggleButton.textContent)
            .toBe("Hide Past Enrollments");

        toggleButton.click();

        expect(toggleButton.textContent)
            .toBe("Show Past Enrollments");
    });

    test("updates aria-expanded when toggled", () => {

        setupEnrollmentToggle();
        toggleButton.click();

        expect(toggleButton.getAttribute("aria-expanded"))
            .toBe("true");

        toggleButton.click();
        expect(toggleButton.getAttribute("aria-expanded"))
            .toBe("false");
    });

});