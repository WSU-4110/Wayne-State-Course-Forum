/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

describe("loadCourseInfo()", () => {

    let loadCourseInfo;
    let originalFetch;

    beforeEach(() => {
        originalFetch = global.fetch;

        document.body.innerHTML = `
            <div id="course-name"></div>
            <a id="course-catalog-link"></a>
        `;

        global.fetch = jest.fn();

        jest.spyOn(console, "error")
            .mockImplementation(() => {});

        const code = fs.readFileSync(
            path.join(__dirname, "../../frontend/js/course.js"),
            "utf8"
        );

        const functionCode = code.slice(
            code.indexOf("async function loadCourseInfo()"),
            code.indexOf("function escapeHtml(")
        );

        loadCourseInfo = window.eval(
            '(function() {' +
            'const API_BASE = "https://wayne-state-course-forum.onrender.com/api";\n' +
            'const courseCode = "CSC 4110";\n' +
            functionCode +
            '\nreturn loadCourseInfo;\n})()'
        );
    });

    afterEach(() => {
        global.fetch = originalFetch;
        jest.restoreAllMocks();
        document.body.innerHTML = "";
    });

    test("Retrieves and displays the correct course name", async () => {

        fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                course_name: "Software Engineering"
            })
        });

        await loadCourseInfo();

        expect(
            document.getElementById("course-name").textContent
        ).toBe("Software Engineering");
    });

    test("Displays a message when the course is not found", async () => {

        fetch.mockResolvedValue({
            ok: false,
            status: 404
        });

        await loadCourseInfo();

        expect(
            document.getElementById("course-name").textContent
        ).toBe("Course detail not found");
    });

    test("Handles database API connection errors", async () => {

        fetch.mockRejectedValue(
            new Error("Connection failed")
        );

        await loadCourseInfo();

        expect(
            document.getElementById("course-name").textContent
        ).toBe("Error loading course info");
    });

    test("Uses the correct course API endpoint", async () => {

        fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                course_name: "Software Engineering"
            })
        });

        await loadCourseInfo();

        expect(fetch).toHaveBeenCalledWith(
            "https://wayne-state-course-forum.onrender.com/api/courses/CSC%204110"
        );
    });
});
