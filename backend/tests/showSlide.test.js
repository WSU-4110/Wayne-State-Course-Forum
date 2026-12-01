/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

describe("showSlide()", () => {

    beforeEach(() => {
        jest.useFakeTimers();

        document.body.innerHTML = `
            <div class="hero-slideshow">
                <div class="slide active"></div>
                <div class="slide"></div>
                <div class="slide"></div>

                <button class="previous"></button>
                <button class="next"></button>

                <button class="indicator"></button>
                <button class="indicator"></button>
                <button class="indicator"></button>
            </div>
        `;

        const code = fs.readFileSync(
            path.join(__dirname, "../../frontend/js/slideshow.js"),
            "utf8"
        );

        const originalAdd = document.addEventListener.bind(document);
        const listener = jest.spyOn(document, "addEventListener")
            .mockImplementation((type, callback, options) => {
                if (type === "DOMContentLoaded") {
                    callback();
                } else {
                    originalAdd(type, callback, options);
                }
            });

        try {
            window.eval(code);
        } finally {
            listener.mockRestore();
        }
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        document.body.innerHTML = "";
    });

    test("Displays the selected slide", () => {
        document.querySelectorAll(".indicator")[1].click();

        const slides = document.querySelectorAll(".slide");

        expect(slides[1].classList.contains("active")).toBe(true);
        expect(slides[0].classList.contains("active")).toBe(false);
    });

    test("Returns to first slide after last slide", () => {
        document.querySelectorAll(".indicator")[2].click();
        document.querySelector(".next").click();

        const slides = document.querySelectorAll(".slide");

        expect(slides[0].classList.contains("active")).toBe(true);
    });

    test("Moves backward from first slide to last slide", () => {
        document.querySelector(".previous").click();

        const slides = document.querySelectorAll(".slide");

        expect(slides[2].classList.contains("active")).toBe(true);
    });

    test("Updates the correct slideshow indicator", () => {
        document.querySelectorAll(".indicator")[1].click();

        const indicators = document.querySelectorAll(".indicator");

        expect(indicators[1].classList.contains("active")).toBe(true);
        expect(indicators[1].getAttribute("aria-pressed")).toBe("true");
        expect(indicators[0].getAttribute("aria-pressed")).toBe("false");
    });
});
