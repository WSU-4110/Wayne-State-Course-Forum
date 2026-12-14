
jest.mock("axios", () => ({
    get: jest.fn()
}));
//validateMajor caches already seen majors so the first part before the tests are just ensuring that they dont populate actual cached stuff
//addittionally the normal setup.
describe("validateMajor()", () => {

    let validateMajor;
    let axios;

    const sampleHTML = `
        <ul>
            <li><a>Computer Science (B.S.)</a></li>
            <li><a>Mechanical Engineering (B.S.)</a></li>
            <li><a>Mathematics (M.S.)</a></li>
            <li><a>History (Minor)</a></li>
        </ul>
    `;

    beforeEach(() => {
        jest.resetModules();

        axios = require("axios");
        validateMajor = require("../validateMajor");

        axios.get.mockResolvedValue({
            data: sampleHTML
        });
    });

    test("Returns the official name of a valid major", async () => {
        expect(await validateMajor("Computer Science"))
            .toBe("Computer Science");
    });

    test("Returns null for a nonexistent major", async () => {
        expect(await validateMajor("Fake Major"))
            .toBeNull();
    });

    test("Accepts lowercase major names", async () => {
        expect(await validateMajor("computer science"))
            .toBe("Computer Science");
    });

    test("Handles unnecessary whitespace", async () => {
        expect(await validateMajor("  Computer   Science  "))
            .toBe("Computer Science");
    });

    test("Rejects an empty string", async () => {
        expect(await validateMajor(""))
            .toBeNull();

        expect(axios.get).not.toHaveBeenCalled();
    });

    test("Rejects whitespace-only input", async () => {
        expect(await validateMajor("    "))
            .toBeNull();

        expect(axios.get).not.toHaveBeenCalled();
    });

    test("Rejects non-string input", async () => {
        expect(await validateMajor(null)).toBeNull();
        expect(await validateMajor(123)).toBeNull();
        expect(await validateMajor(undefined)).toBeNull();

        expect(axios.get).not.toHaveBeenCalled();
    });

    test("Does not recognize minors as majors", async () => {
        expect(await validateMajor("History"))
            .toBeNull();
    });

    test("Requests the correct bulletin URL", async () => {
        await validateMajor("Computer Science");

        expect(axios.get).toHaveBeenCalledWith(
            "https://bulletins.wayne.edu/programs/",
            { timeout: 10000 }
        );
    });

    test("Uses cached programs for subsequent requests", async () => {
        await validateMajor("Computer Science");
        await validateMajor("Mechanical Engineering");

        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    test("Throws an error when no valid programs are found", async () => {
        axios.get.mockResolvedValue({
            data: "<html></html>"
        });

        await expect(validateMajor("Computer Science"))
            .rejects.toThrow("Unable to retrieve WSU majors.");
    });

    test("Handles network connection errors", async () => {
        axios.get.mockRejectedValue(
            new Error("Network error")
        );

        await expect(validateMajor("Computer Science"))
            .rejects.toThrow("Network error");
    });

});
