// Check whether the user is logged in

async function checkAuth() {
    const guestLinks = document.getElementById("guestLinks");
    const userAccount = document.getElementById("userAccount");
    const userGreeting = document.getElementById("userGreeting");

    // Remove any existing administrator navigation link
    document.getElementById("adminDashboardLink")?.remove();

    try {
        const response = await fetch(
            "https://wayne-state-course-forum.onrender.com/api/auth/me",
            {
                credentials: "include"
            }
        );

        if (response.ok) {
            // User is logged in
            const data = await response.json();

            userGreeting.textContent = `Hello ${data.user.email}!`;
            userAccount.hidden = false;
            guestLinks.hidden = true;

            const myProfileLink = document.getElementById("myProfileLink");

            if (myProfileLink && data.user) {
                myProfileLink.href =
                    `profile.html?userId=${data.user.user_id}`;
            }

            // Display the Admin Dashboard link only for administrators
            if (data.user.role === "admin" && myProfileLink) {

                const adminLink = document.createElement("a");

                adminLink.id = "adminDashboardLink";
                adminLink.href = "admin.html";
                adminLink.textContent = "Admin Dashboard";
                adminLink.className = myProfileLink.className;

                myProfileLink.insertAdjacentElement(
                    "afterend",
                    adminLink
                );
            }

        } else if (response.status === 401) {
            // User is not logged in
            guestLinks.hidden = false;
            userAccount.hidden = true;

        } else {
            console.error(
                "Authentication check returned:",
                response.status
            );

            guestLinks.hidden = false;
            userAccount.hidden = true;
        }

    } catch (error) {
        console.error("Authentication check failed:", error);

        guestLinks.hidden = false;
        userAccount.hidden = true;
    }
}

checkAuth();


// Log out the current user
async function logout() {
    try {
        const response = await fetch(
            "https://wayne-state-course-forum.onrender.com/api/auth/logout",
            {
                method: "POST",
                credentials: "include"
            }
        );

        if (response.ok) {
            window.location.href = "index.html";
        } else {
            alert("Could not log out. Please try again.");
        }

    } catch (error) {
        console.error("Logout request failed:", error);
        alert("Could not connect to the server.");
    }
}


// Connect the Log Out button to the logout function
const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
}
