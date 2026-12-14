
const { scrapeCourses } = require("../scrapeCourses");
const pool = require("../db");
const axios = require("axios");

jest.mock("../db", () => ({
    query: jest.fn(),
    connect: jest.fn()
}));

jest.mock("axios");
//mock jest environment with dependencies
describe("scrapeCourses()", () => {

    let client;

    const sampleHTML = `
        <div class="courseblocktitle">
            CSC 4110 Software Engineering Cr. 3
        </div>
        <div class="courseblocktitle">
            CSC 3020 Java Programming Cr. 4
        </div>
    `;

    beforeEach(() => {
        jest.resetAllMocks();

        client = {
            query: jest.fn().mockResolvedValue({}),
            release: jest.fn()
        };

        pool.connect.mockResolvedValue(client);

        axios.get.mockResolvedValue({
            data: sampleHTML
        });
    });
    //exists?
    test("Requests the correct bulletin URL", async () => {
        await scrapeCourses("CSC");

        expect(axios.get).toHaveBeenCalledWith(
            "https://bulletins.wayne.edu/courses/csc/"
        );
    });
    //returns correctly
    test("Normalizes lowercase subjects and whitespace", async () => {
        await scrapeCourses("  csc  ");

        expect(axios.get).toHaveBeenCalledWith(
            "https://bulletins.wayne.edu/courses/csc/"
        );
    });
    //using the real data
    test("Correctly extracts multiple courses from HTML", async () => {
        const courses = await scrapeCourses("CSC");

        expect(courses).toEqual([
            {
                subject: "CSC",
                courseNumber: "4110",
                courseTitle: "Software Engineering",
                credits: "3"
            },
            {
                subject: "CSC",
                courseNumber: "3020",
                courseTitle: "Java Programming",
                credits: "4"
            }
        ]);
    });
    //database flow
    test("Inserts the correct course information into the database", async () => {
        await scrapeCourses("CSC");

        expect(client.query).toHaveBeenCalledWith(
            expect.stringContaining("INSERT INTO courses"),
            ["CSC", "4110", "Software Engineering", "3"]
        );

        expect(client.query).toHaveBeenCalledWith(
            expect.stringContaining("INSERT INTO courses"),
            ["CSC", "3020", "Java Programming", "4"]
        );
    });
    
    test("Commits the transaction and releases the connection", async () => {
        await scrapeCourses("CSC");

        expect(client.query).toHaveBeenNthCalledWith(
            1, "BEGIN"
        );

        expect(client.query).toHaveBeenLastCalledWith(
            "COMMIT"
        );

        expect(client.release).toHaveBeenCalledTimes(1);
    });

    test("Throws an error when no courses are found", async () => {
        axios.get.mockResolvedValue({
            data: "<html></html>"
        });

        await expect(scrapeCourses("CSC"))
            .rejects.toThrow("No courses were found for CSC");

        expect(pool.connect).not.toHaveBeenCalled();
    });

    test("Rolls back the transaction when course credits are missing", async () => {
        axios.get.mockResolvedValue({
            data: `
                <div class="courseblocktitle">
                    CSC 4110 Software Engineering
                </div>
            `
        });

        await expect(scrapeCourses("CSC"))
            .rejects.toThrow("Invalid credits for CSC 4110");

        expect(client.query).toHaveBeenCalledWith("ROLLBACK");
        expect(client.query).not.toHaveBeenCalledWith("COMMIT");
        expect(client.release).toHaveBeenCalledTimes(1);
    });

    test("Rolls back the transaction when database insertion fails", async () => {
        client.query
            .mockResolvedValueOnce({})
            .mockRejectedValueOnce(
                new Error("Database insertion failed")
            );

        await expect(scrapeCourses("CSC"))
            .rejects.toThrow("Database insertion failed");

        expect(client.query).toHaveBeenCalledWith("ROLLBACK");
        expect(client.query).not.toHaveBeenCalledWith("COMMIT");
        expect(client.release).toHaveBeenCalledTimes(1);
    });

    test("Handles failed requests to the bulletin", async () => {
        axios.get.mockRejectedValue(
            new Error("Network error")
        );

        await expect(scrapeCourses("CSC"))
            .rejects.toThrow("Network error");

        expect(pool.connect).not.toHaveBeenCalled();
    });

});
