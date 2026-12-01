/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

describe("startSlideshow()", () => {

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

    test("Automatically advances after five seconds", () => {
        jest.advanceTimersByTime(5000);

        const slides = document.querySelectorAll(".slide");

        expect(slides[1].classList.contains("active")).toBe(true);
    });

    test("Does not advance before five seconds", () => {
        jest.advanceTimersByTime(4999);

        const slides = document.querySelectorAll(".slide");

        expect(slides[0].classList.contains("active")).toBe(true);
    });

    test("Resets the timer after manual navigation", () => {
        jest.advanceTimersByTime(3000);

        document.querySelector(".next").click();

        jest.advanceTimersByTime(2000);

        const slides = document.querySelectorAll(".slide");

        expect(slides[1].classList.contains("active")).toBe(true);

        jest.advanceTimersByTime(3000);

        expect(slides[2].classList.contains("active")).toBe(true);
    });
});
