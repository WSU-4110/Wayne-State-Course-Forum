const API_BASE = "https://wayne-state-course-forum.onrender.com/api";

const dashboard = document.getElementById("admin-dashboard");
const accessMessage = document.getElementById("access-message");
const reportsList = document.getElementById("reports-list");
const reportFilter = document.getElementById("report-filter");
const adminMessage = document.getElementById("admin-message");

let reports = [];
let actionInProgress = false;


/*-------------------- ESCAPE HTML --------------------*/

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}


/*-------------------- FORMAT DATE --------------------*/

function formatDate(value) {
    if (!value) return "Not available";

    return new Date(value).toLocaleString();
}


/*-------------------- DISPLAY MESSAGES --------------------*/

function showMessage(message, success = true) {
    adminMessage.hidden = false;

    adminMessage.textContent = message;

    adminMessage.className = success
        ? "admin-message message-success"
        : "admin-message message-error";
}


/*-------------------- VERIFY ADMINISTRATOR --------------------*/

async function verifyAdmin() {
    try {
        const res = await fetch(`${API_BASE}/auth/me`, {
            credentials: "include"
        });

        if (!res.ok) {
            accessMessage.textContent =
                "You must log in as an administrator.";

            return false;
        }

        const data = await res.json();
        const user = data.user;

        if (!user || user.role !== "admin") {
            accessMessage.textContent =
                "Access denied. Administrator privileges are required.";

            return false;
        }

        document.getElementById("admin-user").textContent =
            `Logged in as administrator: ${user.email}`;

        accessMessage.hidden = true;
        dashboard.hidden = false;

        return true;

    } catch (error) {
        console.error("Administrator verification failed:", error);

        accessMessage.textContent =
            "Unable to verify administrator access.";

        return false;
    }
}


/*-------------------- WEBSITE STATISTICS --------------------*/

async function loadStatistics() {
    try {
        const res = await fetch(`${API_BASE}/admin/stats`, {
            credentials: "include"
        });

        if (!res.ok) {
            throw new Error("Unable to retrieve statistics.");
        }

        const stats = await res.json();

        document.getElementById("total-users").textContent =
            stats.total_users;

        document.getElementById("total-courses").textContent =
            stats.total_courses;

        document.getElementById("total-posts").textContent =
            stats.total_posts;

        document.getElementById("total-comments").textContent =
            stats.total_comments;

        document.getElementById("verified-users").textContent =
            stats.verified_users;

        document.getElementById("unverified-users").textContent =
            stats.unverified_users;

    } catch (error) {
        console.error("Error loading statistics:", error);
    }
}

/*-------------------- LOAD REPORTS --------------------*/

async function loadReports() {
    reportsList.textContent = "Loading reports...";

    try {
        const res = await fetch(`${API_BASE}/admin/reports`, {
            credentials: "include"
        });

        if (res.status === 401 || res.status === 403) {
            reports = [];
            reportsList.textContent = "";
            dashboard.hidden = true;
            accessMessage.hidden = false;

            accessMessage.textContent =
                "Administrator access is required.";

            return false;
        }

        if (!res.ok) {
            throw new Error("Unable to retrieve reports.");
        }

        reports = await res.json();

        updateStatistics();
        renderReports();

        return true;

    } catch (error) {
        console.error("Error loading reports:", error);

        reports = [];
        updateStatistics();

        reportsList.textContent =
            "Unable to load reports. Please try again.";

        return false;
    }
}


/*-------------------- DASHBOARD STATISTICS --------------------*/

function updateStatistics() {

    document.getElementById("total-reports").textContent =
        reports.length;

    document.getElementById("pending-reports").textContent =
        reports.filter(r => r.status === "pending").length;

    document.getElementById("flagged-reports").textContent =
        reports.filter(r =>
            r.ai_status === "completed" &&
            r.ai_flagged === true
        ).length;

    // Count unique hidden posts instead of duplicate reports.
    const hiddenPosts = new Set(
        reports
            .filter(r => r.is_hidden === true)
            .map(r => r.post_id)
    );

    document.getElementById("hidden-posts").textContent =
        hiddenPosts.size;
}


/*-------------------- AI MODERATION RESULTS --------------------*/

function renderAIResults(report) {

    if (report.ai_status === "completed") {

        const categories = report.ai_categories || {};
        const scores = report.ai_category_scores || {};

        const flaggedCategories = Object.entries(categories)
            .filter(([category, flagged]) => flagged === true);

        const categoryList = flaggedCategories.length > 0
            ? flaggedCategories.map(([category]) => {

                const score = scores[category];

                const scoreText = typeof score === "number"
                    ? ` — Model score: ${(score * 100).toFixed(2)}%`
                    : "";

                return `
                    <li>
                        ${escapeHtml(category)}
                        ${escapeHtml(scoreText)}
                    </li>
                `;

            }).join("")
            : "<li>No categories flagged.</li>";

        const resultText = report.ai_flagged === true
            ? "Potentially harmful content detected"
            : report.ai_flagged === false
                ? "No harmful content flagged"
                : "Flag result unavailable";

        const resultClass = report.ai_flagged === true
            ? "ai-flagged"
            : report.ai_flagged === false
                ? "ai-not-flagged"
                : "ai-unavailable";

        return `
            <div class="ai-result">

                <h4>AI Moderation Results</h4>

                <p class="${resultClass}">
                    ${resultText}
                </p>

                <strong>Flagged Categories:</strong>

                <ul>
                    ${categoryList}
                </ul>

                <p>
                    <strong>AI Model:</strong>
                    ${escapeHtml(report.ai_model || "Unknown")}
                </p>

                <p>
                    <strong>Analyzed At:</strong>
                    ${escapeHtml(formatDate(report.ai_analyzed_at))}
                </p>

                <small>
                    AI results are advisory.
                    Model scores are not guaranteed probabilities.
                    Administrator review is required.
                </small>

            </div>
        `;
    }

    if (report.ai_status === "failed") {
        return `
            <div class="ai-result">

                <h4>AI Moderation Results</h4>

                <p class="ai-unavailable">
                    AI moderation failed.
                </p>

                <p>
                    Run AI moderation again or review
                    the reported post manually.
                </p>

            </div>
        `;
    }

    return `
        <div class="ai-result">

            <h4>AI Moderation Results</h4>

            <p class="ai-unavailable">
                No current AI moderation result.
            </p>

            <p>
                Run AI moderation to analyze
                the reported post.
            </p>

        </div>
    `;
}


/*-------------------- FILTER REPORTS --------------------*/

function getFilteredReports() {

    const filter = reportFilter.value;

    switch (filter) {

        case "pending":
            return reports.filter(r => r.status === "pending");

        case "dismissed":
            return reports.filter(r => r.status === "dismissed");

        case "resolved":
            return reports.filter(r => r.status === "resolved");

        case "flagged":
            return reports.filter(r =>
                r.ai_status === "completed" &&
                r.ai_flagged === true
            );

        case "hidden":
            return reports.filter(r => r.is_hidden === true);

        default:
            return reports;
    }
}


/*-------------------- DISPLAY REPORTS --------------------*/

function renderReports() {

    const filteredReports = getFilteredReports();

    if (filteredReports.length === 0) {
        reportsList.innerHTML =
            "<p>No reports found.</p>";

        return;
    }

    reportsList.innerHTML = filteredReports.map(report => {

        const reportId = Number(report.report_id);
        const postId = Number(report.post_id);

        const status = escapeHtml(report.status);

        const visibility = report.is_hidden
            ? "Hidden"
            : "Visible";

        return `
            <article class="report-card"
                     data-report-id="${reportId}"
                     data-post-id="${postId}">

                <h3>
                    Report #${reportId}
                </h3>

                <span class="status-badge status-${status}">
                    ${status.toUpperCase()}
                </span>

                <p class="report-meta">
                    <strong>Post ID:</strong> ${postId}
                </p>

                <p class="report-meta">
                    <strong>Reported By:</strong>
                    ${escapeHtml(report.reporter_email)}
                </p>

                <p class="report-meta">
                    <strong>Reported At:</strong>
                    ${escapeHtml(formatDate(report.created_at))}
                </p>

                <p>
                    <strong>Report Reason:</strong>
                    ${escapeHtml(report.reason)}
                </p>

                <div class="reported-content">

                    <h4>Reported Post</h4>

                    <p>
                        <strong>Title:</strong>
                        ${escapeHtml(report.title)}
                    </p>

                    <p>
                        <strong>Author:</strong>
                        ${escapeHtml(report.author_email)}
                    </p>

                    <p>
                        <strong>Content:</strong>
                        ${escapeHtml(report.content)}
                    </p>

                    <p>
                        <strong>Post Visibility:</strong>
                        ${visibility}
                    </p>

                </div>

                ${renderAIResults(report)}

                ${report.reviewed_at ? `
                    <p class="report-meta">
                        <strong>Reviewed At:</strong>
                        ${escapeHtml(formatDate(report.reviewed_at))}
                    </p>
                ` : ""}

                <div class="report-actions">

                    <button type="button"
                            class="admin-btn btn-ai"
                            data-action="moderate">

                        Run AI Moderation

                    </button>

                    ${report.status === "pending" ? `
                        <button type="button"
                                class="admin-btn btn-dismiss"
                                data-action="dismiss">

                            Dismiss Report

                        </button>
                    ` : ""}

                    ${!report.is_hidden ? `
                        <button type="button"
                                class="admin-btn btn-hide"
                                data-action="hide">

                            Hide Post

                        </button>
                    ` : `
                        <button type="button"
                                class="admin-btn btn-restore"
                                data-action="restore">

                            Restore Post

                        </button>
                    `}

                </div>

            </article>
        `;

    }).join("");
}


/*-------------------- DISABLE ACTION BUTTONS --------------------*/

function setBusy(busy) {

    actionInProgress = busy;

    document.querySelectorAll(".report-actions button")
        .forEach(button => {
            button.disabled = busy;
        });

    document.getElementById("refresh-reports").disabled = busy;

    reportFilter.disabled = busy;
}


/*-------------------- ADMINISTRATOR ACTIONS --------------------*/

async function performAction(action, reportId, postId) {

    if (actionInProgress) return;

    let endpoint;
    let method;
    let confirmation;

    switch (action) {

        case "moderate":

            endpoint = `/admin/reports/${reportId}/moderate`;

            method = "POST";

            confirmation =
                "Analyze this reported post using AI moderation?";

            break;

        case "dismiss":

            endpoint = `/admin/reports/${reportId}/dismiss`;

            method = "PATCH";

            confirmation =
                "Are you sure you want to dismiss this report?";

            break;

        case "hide":

            endpoint = `/admin/posts/${postId}/hide`;

            method = "PATCH";

            confirmation =
                "Hide this post and resolve its pending reports?";

            break;

        case "restore":

            endpoint = `/admin/posts/${postId}/restore`;

            method = "PATCH";

            confirmation =
                "Are you sure you want to restore this post?";

            break;

        default:
            return;
    }

    if (!confirm(confirmation)) return;

    setBusy(true);

    showMessage("Processing administrator action...");

    try {

        const res = await fetch(`${API_BASE}${endpoint}`, {
            method: method,
            credentials: "include"
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401 || res.status === 403) {

            reports = [];
            reportsList.textContent = "";

            dashboard.hidden = true;
            accessMessage.hidden = false;

            accessMessage.textContent =
                "Administrator access is required.";

            return;
        }

        if (!res.ok) {
            throw new Error(
                data.message ||
                data.error ||
                "Administrator action failed."
            );
        }

        await loadStatistics();
        const refreshed = await loadReports();

        if (refreshed) {
            showMessage(
                data.message || "Action completed successfully."
            );
        } else {
            showMessage(
                "Action completed, but reports could not be refreshed.",
                false
            );
        }

    } catch (error) {

        console.error("Administrator action failed:", error);

        // Refresh reports to display the latest AI status.
        await loadReports();

        showMessage(error.message, false);

    } finally {

        setBusy(false);
    }
}


/*-------------------- HANDLE BUTTON CLICKS --------------------*/

reportsList.addEventListener("click", async (event) => {

    const button = event.target.closest("button[data-action]");

    if (!button || actionInProgress) return;

    const reportCard = button.closest(".report-card");

    if (!reportCard) return;

    const action = button.dataset.action;
    const reportId = reportCard.dataset.reportId;
    const postId = reportCard.dataset.postId;

    await performAction(action, reportId, postId);
});


/*-------------------- HANDLE FILTER --------------------*/

reportFilter.addEventListener("change", () => {

    renderReports();
});


/*-------------------- REFRESH REPORTS --------------------*/

document.getElementById("refresh-reports")
    .addEventListener("click", async () => {

        if (actionInProgress) return;

        setBusy(true);

        try {
            const refreshed = await loadReports();

            if (refreshed) {
                showMessage("Reports refreshed successfully.");
            } else {
                showMessage("Unable to refresh reports.", false);
            }

        } finally {
            setBusy(false);
        }
    });


/*-------------------- INITIALIZE DASHBOARD --------------------*/

async function init() {

    const authorized = await verifyAdmin();

    if (authorized) {
        setBusy(true);

        try {
            await loadStatistics();
            await loadReports();
        } finally {
            setBusy(false);
        }
    }
}

init();
