
/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");
//allows file readability and simulates browser

const code = fs.readFileSync(
    path.join(__dirname, "../../frontend/js/recent-courses.js"),
    "utf8"
);

window.eval(code);
//runs the js


//creating the actual tests
describe("shortenPost()", () => {
    //all test cases that i can think of
    test("Returns short text unchanged", () => {
        expect(window.shortenPost("Hello", 10)).toBe("Hello");
    });

    test("Shortens text exceeding the character limit", () => {
        expect(window.shortenPost("Hello World", 5)).toBe("Hello...");
    });

    test("Handles text equal to the character limit", () => {
        expect(window.shortenPost("Hello", 5)).toBe("Hello");
    });

    test("Removes unnecessary whitespace", () => {
        expect(window.shortenPost("  Hello   World  ")).toBe("Hello World");
    });

    test("Handles an empty string", () => {
        expect(window.shortenPost("")).toBe("");
    });

    test("Handles null input", () => {
        expect(window.shortenPost(null)).toBe("");
    });

    test("Uses the default character limit of 120", () => {
        expect(window.shortenPost("a".repeat(130)))
            .toBe("a".repeat(120) + "...");
    });

    test("Removes trailing whitespace before adding ellipsis", () => {
        expect(window.shortenPost("Hello World", 6)).toBe("Hello...");
    });

});
