/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

describe("Login submission handler", () => {

    let loginHandler;
    let originalFetch;

    beforeEach(() => {
        originalFetch = global.fetch;

        document.body.innerHTML = `
            <form id="loginForm">
                <input id="email" type="email">
                <input id="password" type="password">
                <button type="submit">Log In</button>
            </form>
            <div id="loginMessage"></div>
        `;

        global.fetch = jest.fn();

        jest.spyOn(window, "alert")
            .mockImplementation(() => {});

        jest.spyOn(console, "error")
            .mockImplementation(() => {});

        jest.spyOn(console, "log")
            .mockImplementation(() => {});

        const form = document.getElementById("loginForm");

        const listener = jest.spyOn(form, "addEventListener")
            .mockImplementation((type, callback) => {
                if (type === "submit") {
                    loginHandler = callback;
                }
            });

        const code = fs.readFileSync(
            path.join(__dirname, "../../frontend/js/login.js"),
            "utf8"
        );

        try {
            window.eval(code);
        } finally {
            listener.mockRestore();
        }
    });

    afterEach(() => {
        global.fetch = originalFetch;
        jest.restoreAllMocks();
        document.body.innerHTML = "";
    });

    function enterCredentials(email, password) {
        document.getElementById("email").value = email;
        document.getElementById("password").value = password;
    }

    test("Rejects login when email is missing", async () => {

        enterCredentials("", "TestPassword123");

        await loginHandler({
            preventDefault: jest.fn()
        });

        expect(window.alert).toHaveBeenCalledWith(
            "Email and password are required."
        );

        expect(fetch).not.toHaveBeenCalled();
    });

    test("Rejects login when password is missing", async () => {

        enterCredentials("student@wayne.edu", "");

        await loginHandler({
            preventDefault: jest.fn()
        });

        expect(window.alert).toHaveBeenCalledWith(
            "Email and password are required."
        );

        expect(fetch).not.toHaveBeenCalled();
    });

    test("Sends credentials to the correct login API endpoint", async () => {

        enterCredentials(
            "student@wayne.edu",
            "TestPassword123"
        );

        fetch.mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => ({
                message: "Invalid credentials"
            })
        });

        await loginHandler({
            preventDefault: jest.fn()
        });

        expect(fetch).toHaveBeenCalledWith(
            "https://wayne-state-course-forum.onrender.com/api/auth/login",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    email: "student@wayne.edu",
                    password: "TestPassword123"
                })
            }
        );
    });

    test("Displays an error for invalid credentials", async () => {

        enterCredentials(
            "student@wayne.edu",
            "WrongPassword"
        );

        fetch.mockResolvedValue({
            ok: false,
            status: 401,
            json: async () => ({
                message: "Invalid credentials"
            })
        });

        await loginHandler({
            preventDefault: jest.fn()
        });

        expect(
            document.getElementById("loginMessage").textContent
        ).toBe("Invalid credentials");
    });

    test("Handles server connection errors", async () => {

        enterCredentials(
            "student@wayne.edu",
            "TestPassword123"
        );

        fetch.mockRejectedValue(
            new Error("Connection failed")
        );

        await loginHandler({
            preventDefault: jest.fn()
        });

        expect(
            document.getElementById("loginMessage").textContent
        ).toBe("Could not connect to the server.");
    });
});
