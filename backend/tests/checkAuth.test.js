/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

describe("checkAuth()", () => {

    let checkAuth;
    let originalFetch;

    beforeEach(() => {
        originalFetch = global.fetch;

        document.body.innerHTML = `
            <span id="guestLinks"></span>
            <span id="userAccount" hidden>
                <span id="userGreeting"></span>
                <a id="myProfileLink"></a>
                <button id="logoutBtn"></button>
            </span>
        `;

        global.fetch = jest.fn();

        jest.spyOn(console, "error")
            .mockImplementation(() => {});

        const code = fs.readFileSync(
            path.join(__dirname, "../../frontend/js/auth.js"),
            "utf8"
        );

        // Prevent the automatic authentication call
        // so each test can control its API response.
        const testCode = code.replace(
            /^\s*checkAuth\(\);\s*$/m,
            ""
        );

        checkAuth = window.eval(
            testCode + "\ncheckAuth;"
        );
    });

    afterEach(() => {
        global.fetch = originalFetch;
        jest.restoreAllMocks();
        document.body.innerHTML = "";
    });

    test("Displays account information for logged-in users", async () => {

        fetch.mockResolvedValue({
            ok: true,
            json: async () => ({
                user: {
                    user_id: 1,
                    email: "student@wayne.edu"
                }
            })
        });

        await checkAuth();

        expect(
            document.getElementById("userGreeting").textContent
        ).toBe("Hello student@wayne.edu!");

        expect(
            document.getElementById("userAccount").hidden
        ).toBe(false);

        expect(
            document.getElementById("guestLinks").hidden
        ).toBe(true);
    });

    test("Displays login and signup options for guests", async () => {

        fetch.mockResolvedValue({
            ok: false,
            status: 401
        });

        await checkAuth();

        expect(
            document.getElementById("guestLinks").hidden
        ).toBe(false);

        expect(
            document.getElementById("userAccount").hidden
        ).toBe(true);
    });

    test("Handles server connection errors", async () => {

        fetch.mockRejectedValue(
            new Error("Connection failed")
        );

        await checkAuth();

        expect(
            document.getElementById("guestLinks").hidden
        ).toBe(false);

        expect(
            document.getElementById("userAccount").hidden
        ).toBe(true);
    });

    test("Uses the correct authentication API endpoint", async () => {

        fetch.mockResolvedValue({
            ok: false,
            status: 401
        });

        await checkAuth();

        expect(fetch).toHaveBeenCalledWith(
            "https://wayne-state-course-forum.onrender.com/api/auth/me",
            {
                credentials: "include"
            }
        );
    });
});
