// Read the course code from the URL.
const params = new URLSearchParams(window.location.search);
const courseCode = (params.get("course") || "").trim().toUpperCase();

// Base URL for the API
const API_BASE = "https://wayne-state-course-forum.onrender.com/api";

// Get references to the post list and form elements.
const list = document.getElementById("post-list");
const form = document.getElementById("post-form");

const ALLOWED_TAGS = [
  "Assignment Heavy",
  "Project Heavy",
  "Exam Heavy",
  "Mixed Workload",
  "Other"
];

const tagFilterSelect = document.getElementById("tag-filter");
const sortPostsSelect = document.getElementById("sort-posts");

if (courseCode === "") {
    // No course in the link.
    document.getElementById("course-info").hidden = true;
    document.getElementById("posts").hidden = true;
    document.getElementById("not-found").hidden = false;

} else {

    document.getElementById("course-code").textContent = courseCode;
    document.getElementById("course-name").textContent = "Course name coming soon";
    document.title = courseCode + " | WSU Course Forum";

    let currentUserId = null;


    /*-------------------- CURRENT USER --------------------*/

    async function loadCurrentUser() {
        try {
            const res = await fetch(`${API_BASE}/auth/me`, {
                credentials: "include"
            });

            if (res.ok) {
                const data = await res.json();
                currentUserId = data.user.user_id ?? data.user.id;
            }

        } catch (err) {
            console.error("Failed to load current user:", err);
        }
    }


    /*-------------------- COURSE INFORMATION --------------------*/

    async function loadCourseInfo() {
        try {
            const res = await fetch(
                `${API_BASE}/courses/${encodeURIComponent(courseCode)}`
            );

            if (res.ok) {
                const course = await res.json();

                document.getElementById("course-name").textContent =
                    course.course_name;

                // Link directly to the course in the WSU Bulletin.
                const match = courseCode.match(/^([A-Z]+)\s*(\d+)$/);

                if (match) {
                    const subject = match[1].toLowerCase();

                    const courseText =
                        `${match[1]} ${match[2]} ${course.course_name}`;

                    document.getElementById("course-catalog-link").href =
                        `https://bulletins.wayne.edu/courses/${subject}/#:~:text=${encodeURIComponent(courseText).replace(/-/g, "%2D")}`;
                }

            } else {
                document.getElementById("course-name").textContent =
                    "Course detail not found";
            }

        } catch (err) {
            console.error("Failed to load course info:", err);

            document.getElementById("course-name").textContent =
                "Error loading course info";
        }
    }


    /*-------------------- ESCAPE HTML --------------------*/

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }


    /*-------------------- LOAD POSTS --------------------*/

    async function loadPosts() {
        try {
            const queryParams = new URLSearchParams({ course: courseCode });

            if (tagFilterSelect && tagFilterSelect.value && tagFilterSelect.value !== "all") {
                queryParams.set("tag", tagFilterSelect.value);
            }
            if (sortPostsSelect && sortPostsSelect.value) {
                queryParams.set("sort", sortPostsSelect.value);
            }
            
            const res = await fetch(
                `${API_BASE}/posts?${queryParams.toString()}`,
                { credentials: "include" }
            );

            if (!res.ok) {
                throw new Error("Failed to retrieve posts.");
            }

            const posts = await res.json();

            //check and displays a distinct message when no filter is active versus when a category filter returns zero matches
            if (posts.length === 0) {
                const activeTag =
                    tagFilterSelect &&
                    tagFilterSelect.value &&
                    tagFilterSelect.value !== "all"
                        ? tagFilterSelect.value
                        : "";

                const emptyText = activeTag
                    ? `No posts found in the "${escapeHtml(activeTag)}" category.`
                    : "No posts yet. Be the first to share your experience with this course!";

                list.innerHTML =
                    `<li style='list-style: none; padding: 12px;'>${emptyText}</li>`;
                return;
            }

            list.innerHTML = posts.map(p => {

                const isAuthor =
                    currentUserId && p.user_id === currentUserId;

                const isEdited =
                    p.updated_at &&
                    new Date(p.updated_at) > new Date(p.created_at);

                return `
                    <li data-post-id="${p.post_id}"
                        style="border: 1px solid #ccc;
                               padding: 10px;
                               margin-bottom: 10px;
                               list-style: none;">

                        <div class="post-view">

                            <b>[${escapeHtml(p.tag)}]
                                ${escapeHtml(p.title)}</b>

                            <p>${escapeHtml(p.content)}</p>

                            <small>
                                ${escapeHtml(p.author_email)} •
                                ${new Date(p.created_at).toLocaleDateString()}
                                ${isEdited ? " (edited)" : ""}
                            </small>

                            <div style="margin-top: 8px;">

                                <button type="button"
                                    class="toggle-comments-btn">
                                    Comments
                                </button>

                                ${isAuthor ? `
                                    <button type="button"
                                        class="edit-btn">
                                        Edit
                                    </button>
                                ` : ""}

                                ${isAuthor ? `
                                    <button type="button"
                                        class="delete-btn">
                                        Delete
                                    </button>
                                ` : ""}

                                ${currentUserId && !isAuthor ? `
                                    <button type="button"
                                        class="report-btn"
                                        ${p.has_reported ? "disabled" : ""}>
                                        ${p.has_reported ? "Reported" : "Report Post"}
                                    </button>
                                ` : ""}

                            </div>
                        </div>


                        <!-- Report Post Form -->

                        <div class="post-report-section"
                             hidden
                             style="margin-top: 12px;
                                    padding: 12px;
                                    border: 1px solid #ccc;">

                            <h4>Report Post</h4>

                            <form class="report-form">
                                <label for="report-reason-${p.post_id}">
                                    Reason for reporting:
                                </label>

                                <select id="report-reason-${p.post_id}" class="report-reason-select" required style="width: 100%; padding: 6px; margin: 8px 0;">
                                    <option value="">-- Select a reason --</option>
                                    <option value="Spam or misleading">Spam or misleading</option>
                                    <option value="Harassment or hate speech">Harassment or hate speech</option>
                                    <option value="Academic dishonesty">Academic dishonesty</option>
                                    <option value="Off-topic or irrelevant">Off-topic or irrelevant</option>
                                    <option value="Other">Other</option>
                                </select>

                                <textarea
                                    class="report-custom-reason"
                                    placeholder="Please explain why you are reporting this post..."
                                    maxlength="1000"
                                    rows="4"
                                    aria-label="Custom reason for reporting"
                                    hidden
                                    style="width: 100%;
                                        box-sizing: border-box;
                                        margin: 8px 0;"
                                ></textarea>

                                <p style="font-size: 13px;">
                                    Reported post content may be
                                    analyzed by an external AI
                                    moderation service and reviewed
                                    by an administrator.
                                </p>

                                <button type="submit">
                                    Submit Report
                                </button>

                                <button type="button"
                                    class="cancel-report-btn">
                                    Cancel
                                </button>

                                <p class="report-message"
                                role="status"></p>
                            </form>
                        </div>


                        <!-- Edit Post Form -->

                       <div class="post-edit-form" hidden>

                            <input type="text"
                                class="edit-title"
                                value="${escapeHtml(p.title)}"
                                required />

                            <select class="edit-tag" required>
                                ${ALLOWED_TAGS.map(t => `
                                    <option value="${escapeHtml(t)}" ${p.tag === t ? "selected" : ""}>
                                        ${escapeHtml(t)}
                                    </option>
                                `).join("")}
                            </select>

                            <textarea
                                class="edit-content"
                                required>${escapeHtml(p.content)}</textarea>

                            <button type="button"
                                class="save-edit-btn">
                                Save
                            </button>

                            <button type="button"
                                class="cancel-edit-btn">
                                Cancel
                            </button>

                        </div>


                        <!-- Comments Section -->

                        <div class="comments-section"
                             hidden
                             style="margin-top: 12px;
                                    padding-top: 10px;
                                    border-top: 1px solid #eee;">

                            <ul class="comment-list"
                                style="padding-left: 15px;
                                       margin-bottom: 10px;">
                            </ul>

                            <form class="comment-form">

                                <input type="text"
                                    class="comment-input"
                                    placeholder="Write a comment..."
                                    required />

                                <button type="submit">
                                    Comment
                                </button>

                            </form>

                        </div>

                    </li>
                `;

            }).join("");

        } catch (err) {
            console.error("Failed to load posts:", err);

            list.innerHTML =
                "<li><p>Unable to load posts at this time.</p></li>";
        }
    }


    /*-------------------- LOAD COMMENTS --------------------*/

    async function loadComments(postId, commentListEl) {

        commentListEl.innerHTML = "<li>Loading comments...</li>";

        try {
            const res = await fetch(
                `${API_BASE}/posts/${postId}/comments`
            );

            if (!res.ok) {
                throw new Error("Failed to fetch comments");
            }

            const comments = await res.json();

            if (comments.length === 0) {
                commentListEl.innerHTML =
                    "<li class='no-comments'>No comments yet.</li>";

                return;
            }

            commentListEl.innerHTML = comments.map(c => `
                <li style="margin-bottom: 6px; list-style: disc;">

                    <small>
                        <strong>
                            ${escapeHtml(c.author_email)}
                        </strong>
                        (${new Date(c.created_at).toLocaleDateString()}):
                    </small>

                    <span>${escapeHtml(c.content)}</span>

                </li>
            `).join("");

        } catch (err) {
            console.error("Error loading comments:", err);

            commentListEl.innerHTML =
                "<li>Unable to load comments.</li>";
        }
    }


/*-------------------- REPORT REASON SELECT --------------------*/

    list.addEventListener("change", (e) => {
        if (!e.target.classList.contains("report-reason-select")) return;

        const postItem = e.target.closest("li[data-post-id]");
        const customTextarea = postItem.querySelector(".report-custom-reason");
        const isOther = e.target.value === "Other";

        customTextarea.hidden = !isOther;
    });


    /*-------------------- POST BUTTON ACTIONS --------------------*/

    list.addEventListener("click", async (e) => {

        const postItem = e.target.closest("li[data-post-id]");

        if (!postItem) return;

        const postId = postItem.dataset.postId;
        const viewDiv = postItem.querySelector(".post-view");
        const editDiv = postItem.querySelector(".post-edit-form");


        // Open edit form.

        if (e.target.classList.contains("edit-btn")) {
            viewDiv.hidden = true;
            editDiv.hidden = false;
        }


        // Cancel editing.

        if (e.target.classList.contains("cancel-edit-btn")) {
            editDiv.hidden = true;
            viewDiv.hidden = false;
        }


        // Save edited post.

        if (e.target.classList.contains("save-edit-btn")) {

            const title = postItem.querySelector(
                ".edit-title"
            ).value.trim();

            const tag = postItem.querySelector(
                ".edit-tag"
            ).value.trim();

            const content = postItem.querySelector(
                ".edit-content"
            ).value.trim();

            if (!title || !tag || !content) {
                alert("Title, tag, and content cannot be empty.");
                return;
            }

            try {
                const res = await fetch(
                    `${API_BASE}/posts/${postId}`,
                    {
                        method: "PATCH",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            title,
                            tag,
                            content
                        })
                    }
                );

                if (res.ok) {
                    await loadPosts();

                } else {
                    const errData = await res.json();

                    alert(
                        "Error: " +
                        (errData.error || "Could not update post")
                    );
                }

            } catch (err) {
                console.error("Update failed:", err);
            }
        }


        // Delete post.

        if (e.target.classList.contains("delete-btn")) {

            if (!confirm("Are you sure you want to delete this post?")) {
                return;
            }

            try {
                const res = await fetch(
                    `${API_BASE}/posts/${postId}`,
                    {
                        method: "DELETE",
                        credentials: "include"
                    }
                );

                if (res.ok) {
                    postItem.remove();

                } else {
                    const errData = await res.json();

                    alert(
                        "Error: " +
                        (errData.error || "Could not delete post")
                    );
                }

            } catch (err) {
                console.error("Delete failed:", err);
            }
        }


        // Open or close comments.

        if (e.target.classList.contains("toggle-comments-btn")) {

            const commentsSection = postItem.querySelector(
                ".comments-section"
            );

            const commentListEl = postItem.querySelector(
                ".comment-list"
            );

            commentsSection.hidden = !commentsSection.hidden;

            if (!commentsSection.hidden) {
                await loadComments(postId, commentListEl);
            }
        }


        // Open or close the Report Post form.

        if (e.target.classList.contains("report-btn")) {

            const reportSection = postItem.querySelector(
                ".post-report-section"
            );

            reportSection.hidden = !reportSection.hidden;

            if (!reportSection.hidden) {
                reportSection.querySelector(
                    ".report-reason-select"
                ).focus();
            }
        }


        // Cancel report submission.

        if (e.target.classList.contains("cancel-report-btn")) {

            const reportSection = postItem.querySelector(
                ".post-report-section"
            );

            const reportForm = reportSection.querySelector(
                ".report-form"
            );

            const customTextarea = reportForm.querySelector(
                ".report-custom-reason"
            );

            const submitButton = reportForm.querySelector(
                'button[type="submit"]'
            );

            if (submitButton.disabled) return;

            reportSection.hidden = true;

            reportForm.reset();

            customTextarea.hidden = true;

            reportSection.querySelector(
                ".report-message"
            ).textContent = "";
        }
    });


    /*-------------------- REPORT SUBMISSION --------------------*/

    list.addEventListener("submit", async (e) => {

        if (!e.target.classList.contains("report-form")) return;

        e.preventDefault();

        const reportForm = e.target;

        const postItem = reportForm.closest("li[data-post-id]");

        const postId = postItem.dataset.postId;

        const reasonSelect = reportForm.querySelector(
            ".report-reason-select"
        );

        const customReasonInput = reportForm.querySelector(
            ".report-custom-reason"
        );

        const reportBtn = postItem.querySelector(
            ".report-btn"
        );

        const message = reportForm.querySelector(
            ".report-message"
        );

        const submitButton = reportForm.querySelector(
            'button[type="submit"]'
        );

        const cancelButton = reportForm.querySelector(
            ".cancel-report-btn"
        );

        const reason = reasonSelect.value;
        const customReason = customReasonInput.value.trim();


        // Verify that the student is logged in.

        if (!currentUserId) {
            message.textContent =
                "You must be logged in to report a post.";

            message.style.color = "red";

            return;
        }


        // Validate report reason .

        if (!reason) {
            message.textContent =
                "Please select a report reason.";

            message.style.color = "red";

            return;
        }

        if (reason === "Other" && (!customReason || customReason.length > 1000)) {
            message.textContent =
                "Please enter an explanation of 1 to 1000 characters when selecting 'Other'.";

            message.style.color = "red";

            return;
        }


        // Prevent multiple submissions.

        if (submitButton.disabled) return;

        let reportSubmitted = false;

        submitButton.disabled = true;
        cancelButton.disabled = true;
        reasonSelect.disabled = true;
        customReasonInput.disabled = true;
        if (reportBtn) reportBtn.disabled = true;

        submitButton.textContent = "Submitting...";

        message.textContent = "Submitting your report...";
        message.style.color = "inherit";


        try {

            // The backend saves the report, checks visibility rules, and performs AI moderation.

            const res = await fetch(
                `${API_BASE}/posts/${postId}/report`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        reason,
                        customReason
                    })
                }
            );

            const data = await res.json().catch(() => ({}));

            if (res.ok) {

                if (data.postHidden) {
                    alert("Post reported and hidden from view after reaching the report threshold.");
                    postItem.remove();
                    return;
                }

                reportSubmitted = true;
                reportForm.reset();
                customReasonInput.hidden = true;

                message.textContent =
                    "Post reported successfully. An administrator will review your report.";

                message.style.color = "green";

                if (reportBtn) {
                    reportBtn.disabled = true;
                    reportBtn.textContent = "Reported";
                }

            } else {

                message.textContent =
                    data.error || "Unable to submit report.";

                message.style.color = "red";

                if (res.status === 409) {
                    reportSubmitted = true;
                    if (reportBtn) {
                        reportBtn.disabled = true;
                        reportBtn.textContent = "Reported";
                    }
                }
            }

        } catch (error) {

            console.error("Report submission failed:", error);

            message.textContent =
                "Unable to submit report. Please try again.";

            message.style.color = "red";

        } finally {

            submitButton.disabled = false;
            cancelButton.disabled = false;
            reasonSelect.disabled = false;
            customReasonInput.disabled = false;
            if (reportBtn && !reportSubmitted) {
                reportBtn.disabled = false;
            }

            submitButton.textContent = "Submit Report";
        }
    });


    /*-------------------- COMMENT SUBMISSION --------------------*/

    list.addEventListener("submit", async (e) => {

        if (!e.target.classList.contains("comment-form")) return;

        e.preventDefault();

        const postItem = e.target.closest("li[data-post-id]");
        const postId = postItem.dataset.postId;

        const input = e.target.querySelector(".comment-input");

        const content = input.value.trim();

        if (!content) return;

        try {
            const res = await fetch(
                `${API_BASE}/posts/${postId}/comments`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        content
                    })
                }
            );

            if (res.ok) {

                input.value = "";

                const commentListEl = postItem.querySelector(
                    ".comment-list"
                );

                await loadComments(postId, commentListEl);

            } else {

                const errData = await res.json();

                alert(
                    "Error: " +
                    (errData.error || "Could not post comment")
                );
            }

        } catch (err) {
            console.error("Comment submission failed:", err);
        }
    });


    /*-------------------- CREATE NEW POST --------------------*/

    if (form) {

        form.addEventListener("submit", async (e) => {

            e.preventDefault();

            const title = document.getElementById(
                "post-title"
            ).value;

            const tag = document.getElementById(
                "post-tag"
            ).value;

            const content = document.getElementById(
                "post-content"
            ).value;

            try {
                const res = await fetch(
                    `${API_BASE}/posts`,
                    {
                        method: "POST",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            courseCode: courseCode,
                            title: title,
                            tag: tag,
                            content: content
                        })
                    }
                );

                if (res.ok) {

                    form.reset();

                    await loadPosts();

                } else {

                    const errData = await res.json();

                    alert(
                        "Error: " +
                        (errData.error || "Could not save post")
                    );
                }

            } catch (err) {
                console.error("Submission failed:", err);
            }
        });
    }

    /*-------------------- COURSE RATING --------------------*/

    async function loadCourseRating() {
        try {
            const res = await fetch(
                `${API_BASE}/courses/${encodeURIComponent(courseCode)}/rating`,
                { credentials: "include" }
            );

            if (!res.ok) {
                throw new Error("Failed to load ratings");
            }

            const data = await res.json();

            document.getElementById("average-rating").textContent =
                data.rating_count === 0
                    ? "No ratings yet"
                    : `${data.average_rating.toFixed(1)} / 5 (${data.rating_count} ratings)`;

            document.getElementById("rating-controls").hidden =
                !currentUserId;

            document.getElementById("user-rating").textContent =
                data.user_rating
                    ? `Your rating: ${data.user_rating} / 5`
                    : "You have not rated this course";

            document.querySelectorAll("#rating-stars button")
                .forEach(button => {
                    const value = Number(button.dataset.rating);

                    button.classList.toggle(
                        "selected",
                        value <= (data.user_rating || 0)
                    );

                    button.setAttribute(
                        "aria-pressed",
                        value === data.user_rating
                    );
                });

        } catch (error) {
            console.error("Failed to load course ratings:", error);

            document.getElementById("average-rating").textContent =
                "Unable to load ratings";
        }
    }

/*-------------------- RATING SUBMISSION --------------------*/

document.getElementById("rating-stars")
    .addEventListener("click", async (e) => {

        const button = e.target.closest("button[data-rating]");

        if (!button || !currentUserId) return;

        const rating = Number(button.dataset.rating);
        const message = document.getElementById("rating-message");
        const buttons = document.querySelectorAll("#rating-stars button");

        buttons.forEach(btn => btn.disabled = true);

        try {
            const res = await fetch(
                `${API_BASE}/courses/${encodeURIComponent(courseCode)}/rating`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ rating })
                }
            );

            if (res.ok) {
                message.textContent = "Rating saved!";
                await loadCourseRating();
            } else {
                const data = await res.json();

                message.textContent =
                    data.error || "Unable to save rating";
            }

        } catch (error) {
            console.error("Rating submission failed:", error);
            message.textContent = "Unable to save rating";

        } finally {
            buttons.forEach(btn => btn.disabled = false);
        }
    });


    /*-------------------- INITIALIZE PAGE --------------------*/

    async function init() {

        await loadCurrentUser();
        
        if (tagFilterSelect) {
        tagFilterSelect.addEventListener("change", () => loadPosts());
        }
        if (sortPostsSelect) {
        sortPostsSelect.addEventListener("change", () => loadPosts());
        }
        loadPosts();

        loadCourseInfo();

        loadCourseRating();
    }

    init();
}
