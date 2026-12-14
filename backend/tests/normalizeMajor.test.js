
const { normalizeMajor } = require("../validateMajor");
//no environment needed as all it does is manipulate a string
//all tests are standard tests for manipulating strings and thats pretty much it

describe("normalizeMajor()", () => {

    test("Converts uppercase letters to lowercase", () => {
        expect(normalizeMajor("COMPUTER SCIENCE"))
            .toBe("computer science");
    });

    test("Converts mixed capitalization to lowercase", () => {
        expect(normalizeMajor("Computer Science"))
            .toBe("computer science");
    });

    test("Removes leading and trailing whitespace", () => {
        expect(normalizeMajor("  Computer Science  "))
            .toBe("computer science");
    });

    test("Replaces multiple spaces with a single space", () => {
        expect(normalizeMajor("Computer    Science"))
            .toBe("computer science");
    });

    test("Handles tabs and newline characters", () => {
        expect(normalizeMajor("Computer\t\nScience"))
            .toBe("computer science");
    });

    test("Returns already normalized text unchanged", () => {
        expect(normalizeMajor("computer science"))
            .toBe("computer science");
    });

    test("Handles an empty string", () => {
        expect(normalizeMajor(""))
            .toBe("");
    });

    test("Handles whitespace-only input", () => {
        expect(normalizeMajor("     "))
            .toBe("");
    });

    test("Preserves punctuation in major names", () => {
        expect(normalizeMajor("Pre-Medicine"))
            .toBe("pre-medicine");
    });

});
