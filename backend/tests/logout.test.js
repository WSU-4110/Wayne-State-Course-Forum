/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

describe("logout()", () => {

    let logout;
    let originalFetch;

    beforeEach(() => {
        originalFetch = global.fetch;

        document.body.innerHTML = `
            <button id="logoutBtn">Log Out</button>
        `;

        global.fetch = jest.fn();

        jest.spyOn(window, "alert")
            .mockImplementation(() => {});

        jest.spyOn(console, "error")
            .mockImplementation(() => {});

        const code = fs.readFileSync(
            path.join(__dirname, "../../frontend/js/auth.js"),
            "utf8"
        );

        const testCode = code.replace(
            /^\s*checkAuth\(\);\s*$/m,
            ""
        );

        logout = window.eval(testCode + "\nlogout;");
    });

    afterEach(() => {
        global.fetch = originalFetch;
        jest.restoreAllMocks();
        document.body.innerHTML = "";
    });

    test("Sends logout request to the correct API endpoint", async () => {

        fetch.mockResolvedValue({
            ok: false,
            status: 500
        });

        await logout();

        expect(fetch).toHaveBeenCalledWith(
            "https://wayne-state-course-forum.onrender.com/api/auth/logout",
            {
                method: "POST",
                credentials: "include"
            }
        );
    });

    test("Displays an alert when logout fails", async () => {

        fetch.mockResolvedValue({
            ok: false,
            status: 500
        });

        await logout();

        expect(window.alert).toHaveBeenCalledWith(
            "Could not log out. Please try again."
        );
    });

    test("Handles server connection errors", async () => {

        fetch.mockRejectedValue(
            new Error("Connection failed")
        );

        await logout();

        expect(window.alert).toHaveBeenCalledWith(
            "Could not connect to the server."
        );
    });
});
