
/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

const code = fs.readFileSync(
    path.join(__dirname, "../../frontend/js/recent-courses.js"),
    "utf8"
);
//setup file read and environment...

describe("loadRecent()", () => {

    const course = {
        subject: "CSC",
        course_number: "4110",
        course_name: "Software Engineering",
        title: "Course Review",
        content: "This is a great course."
    };

    //create html environment
    beforeEach(() => {
        document.body.innerHTML = `
            <div id="recent-courses-grid">
                <p>Loading courses...</p>
            </div>
        `;
        //mock function replacing fetch()
        window.fetch = jest.fn();

        jest.spyOn(console, "error")
            .mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        delete window.fetch;
        document.body.innerHTML = "";
    });

    //more mock function replacing
    test("Requests data from the correct API endpoint", async () => {
        window.fetch.mockResolvedValue({
            ok: true,
            json: async () => []
        });

        await window.eval(code);

        expect(window.fetch).toHaveBeenCalledWith(
            "https://wayne-state-course-forum.onrender.com/api/recent-courses"
        );
    });

    test("Displays course information correctly", async () => {
        window.fetch.mockResolvedValue({
            ok: true,
            json: async () => [course]
        });

        await window.eval(code);

        const card = document.querySelector(".news-card");

        expect(card.querySelector("h3").textContent)
            .toBe("CSC 4110 - Software Engineering");

        expect(card.querySelector("h4").textContent)
            .toBe("Course Review");

        expect(card.querySelector("p").textContent)
            .toBe("This is a great course.");

        expect(card.querySelector("a").getAttribute("href"))
            .toBe("course.html?course=CSC%204110");
    });

    test("Displays multiple course cards", async () => {
        window.fetch.mockResolvedValue({
            ok: true,
            json: async () => [
                course,
                {
                    ...course,
                    course_number: "3020"
                }
            ]
        });

        await window.eval(code);

        expect(document.querySelectorAll(".news-card").length)
            .toBe(2);
    });

    test("Handles an empty list of courses", async () => {
        window.fetch.mockResolvedValue({
            ok: true,
            json: async () => []
        });

        await window.eval(code);

        expect(document.getElementById("recent-courses-grid")
            .children.length).toBe(0);
    });

    test("Handles unsuccessful API responses", async () => {
        window.fetch.mockResolvedValue({
            ok: false
        });

        await window.eval(code);

        expect(document.getElementById("recent-courses-grid")
            .textContent).toBe("Unable to load recent courses.");
    });

    test("Handles network connection errors", async () => {
        window.fetch.mockRejectedValue(
            new Error("Network error")
        );

        await window.eval(code);

        expect(document.getElementById("recent-courses-grid")
            .textContent).toBe("Unable to load recent courses.");
    });

});
