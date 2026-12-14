
const { validateCourses } = require("../scrapeCourses");
const pool = require("../db");
const axios = require("axios");
//important necessary stuff

jest.mock("../db", () => ({
    query: jest.fn(),
    connect: jest.fn()
}));

jest.mock("axios");

//setting up jest environment
describe("validateCourses()", () => {

    beforeEach(() => {
        jest.resetAllMocks();
    });
    //self explanatory
    test("Returns true when the course exists in the database", async () => {
        pool.query.mockResolvedValue({
            rows: [
                { course_number: "4110" },
                { course_number: "3020" }
            ]
        });

        expect(await validateCourses("CSC", "4110"))
            .toBe(true);
    });
    //se
    test("Returns false when the course does not exist", async () => {
        pool.query.mockResolvedValue({
            rows: [
                { course_number: "4110" },
                { course_number: "3020" }
            ]
        });

        expect(await validateCourses("CSC", "9999"))
            .toBe(false);
    });
    //returns appropriate abbr 
    test("Normalizes lowercase subjects and extra whitespace", async () => {
        pool.query.mockResolvedValue({
            rows: [{ course_number: "4110" }]
        });

        expect(await validateCourses("  csc  ", " 4110 "))
            .toBe(true);

        expect(pool.query).toHaveBeenCalledWith(
            expect.any(String),
            ["CSC"]
        );
    });
    //
    test("Accepts a numeric course number", async () => {
        pool.query.mockResolvedValue({
            rows: [{ course_number: "4110" }]
        });

        expect(await validateCourses("CSC", 4110))
            .toBe(true);
    });
    //verifies
    test("Does not scrape when the subject exists in the database", async () => {
        pool.query.mockResolvedValue({
            rows: [{ course_number: "4110" }]
        });

        await validateCourses("CSC", "9999");

        expect(axios.get).not.toHaveBeenCalled();
    });

    test("Scrapes the bulletin when the subject is not stored", async () => {
        pool.query.mockResolvedValue({
            rows: []
        });

        axios.get.mockResolvedValue({
            data: `
                <div class="courseblocktitle">
                    CSC 4110 Software Engineering Cr. 3
                </div>
            `
        });

        pool.connect.mockResolvedValue({
            query: jest.fn().mockResolvedValue({}),
            release: jest.fn()
        });

        expect(await validateCourses("CSC", "4110"))
            .toBe(true);

        expect(axios.get).toHaveBeenCalledWith(
            "https://bulletins.wayne.edu/courses/csc/"
        );
    });

    test("Returns false when the scraped courses do not contain the requested course", async () => {
        pool.query.mockResolvedValue({
            rows: []
        });

        axios.get.mockResolvedValue({
            data: `
                <div class="courseblocktitle">
                    CSC 4110 Software Engineering Cr. 3
                </div>
            `
        });

        pool.connect.mockResolvedValue({
            query: jest.fn().mockResolvedValue({}),
            release: jest.fn()
        });

        expect(await validateCourses("CSC", "9999"))
            .toBe(false);
    });

    test("Handles database errors by rejecting the promise", async () => {
        pool.query.mockRejectedValue(
            new Error("Database connection failed")
        );

        await expect(validateCourses("CSC", "4110"))
            .rejects.toThrow("Database connection failed");
    });

});
