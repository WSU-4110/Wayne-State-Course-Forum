const express = require('express');
const router = express.Router();
const db = require('../db');
const { moderatePost } = require('../services/aiModeration');
const { getMajorCode } = require("../validateMajor");

const ALLOWED_REPORT_REASONS = [
  "Spam or misleading",
  "Harassment or hate speech",
  "Academic dishonesty",
  "Off-topic or irrelevant",
  "Other"
];

const ALLOWED_TAGS = [
  "Assignment Heavy",
  "Project Heavy",
  "Exam Heavy",
  "Mixed Workload",
  "Other"
];

const REPORT_HIDE_THRESHOLD = 3;

function parseCourseCode(courseCode) {
  if (typeof courseCode !== "string") return null;
  const clean = courseCode.replace(/\s+/g, "");
  const match = clean.match(/^([A-Za-z]+)(\d+)$/);
  if (!match) return null;

  return {
    subject: match[1].toUpperCase(),
    courseNumber: match[2]
  };
}


// GET /recent-courses
router.get("/recent-courses", async (req, res) => {
  try {
    const query = `
      SELECT
        recent.subject,
        recent.course_number,
        recent.course_name,
        recent.title,
        recent.content,
        recent.created_at
      FROM (
        SELECT DISTINCT ON (p.course_id)
          c.subject,
          c.course_number,
          c.course_name,
          p.title,
          p.content,
          p.created_at,
          p.post_id
        FROM posts p
        JOIN courses c ON p.course_id = c.course_id
        WHERE p.is_hidden = FALSE
        ORDER BY p.course_id, p.created_at DESC, p.post_id DESC
      ) AS recent
      ORDER BY recent.created_at DESC, recent.post_id DESC
      LIMIT 3
    `;

    const result = await db.query(query);
    res.status(200).json(result.rows);

  } catch (error) {
    console.error("Error fetching courses:", error);

    res.status(500).json({
      error: "Failed to retrieve recently active courses"
    });
  }
});


// 1. GET /posts?course=CSC+4110
async function getPostsByCourse(req, res) {
  const courseCode = req.query.course;
  const parsed = parseCourseCode(courseCode);
  const userId = req.session?.userId || null;

  if (!parsed) {
    return res.status(400).json({
      error: "A valid course query parameter is required."
    });
  }

  // 1. Check if the parameter was provided at all
  if (req.query.tag !== undefined) {
    // 2. Reject non-strings (e.g., arrays/objects from query parser) or empty strings
    if (typeof req.query.tag !== "string" || req.query.tag.trim() === "") {
      return res.status(400).json({ error: "Invalid tag parameter. Expected a non-empty string." });
    }
  }

const rawTag = req.query.tag ? req.query.tag.trim() : null;
  let tagFilter = null;

  if (rawTag && rawTag.toLowerCase() !== "all") {
    const matchedTag = ALLOWED_TAGS.find(
      (t) => t.toLowerCase() === rawTag.toLowerCase()
    );
    if (!matchedTag) {
      return res.status(400).json({
        error: `Invalid tag filter. Allowed tags: ${ALLOWED_TAGS.join(", ")}.`
      });
    }
    tagFilter = matchedTag;
  }

  const rawSort = typeof req.query.sort === "string" ? req.query.sort.trim().toLowerCase() : "newest";
  const allowedSorts = ["newest", "oldest", "most_commented"];
  if (!allowedSorts.includes(rawSort)) {
    return res.status(400).json({
      error: "Invalid sort option. Allowed values: newest, oldest, most_commented."
    });
  }

  try {
    const queryParams = [parsed.subject, parsed.courseNumber];
    const whereClauses = [
      "c.subject = $1",
      "c.course_number = $2",
      "p.is_hidden = FALSE"
    ];

    let hasReportedSelect = "FALSE AS has_reported";
    if (userId) {
      queryParams.push(userId);
      hasReportedSelect = `
        EXISTS (
          SELECT 1 FROM reports r
          WHERE r.post_id = p.post_id
            AND r.reported_by = $${queryParams.length}
            AND r.status = 'pending'
        ) AS has_reported
      `;
    }

    if (tagFilter) {
      queryParams.push(tagFilter);
      whereClauses.push(`p.tag = $${queryParams.length}`);
    }

    let orderByClause = "ORDER BY p.created_at DESC";
    if (rawSort === "oldest") {
      orderByClause = "ORDER BY p.created_at ASC";
    } else if (rawSort === "most_commented") {
      orderByClause = "ORDER BY comment_count DESC, p.created_at DESC";
    }

    const query = `
      SELECT
        p.post_id,
        p.user_id,
        p.title,
        p.content,
        p.tag,
        p.created_at,
        p.updated_at,
        u.email AS author_email,
        COALESCE(cc.comment_count, 0)::int AS comment_count,
        ${hasReportedSelect}
      FROM posts p
      JOIN courses c ON p.course_id = c.course_id
      JOIN users u ON p.user_id = u.user_id
      LEFT JOIN (
        SELECT post_id, COUNT(*)::int AS comment_count
        FROM comments
        GROUP BY post_id
      ) cc ON cc.post_id = p.post_id
      WHERE ${whereClauses.join("\n        AND ")}
      ${orderByClause};
    `;

    const result = await db.query(query, queryParams);

    res.status(200).json(result.rows);

  } catch (error) {
    console.error("Error fetching posts:", error);

    res.status(500).json({
      error: "Internal server error."
    });
  }
}

router.get("/posts", getPostsByCourse);


// 2. POST /posts
async function createPost(req, res) {
  const { title, content, tag, courseCode } = req.body;
  const userId = req.session?.userId;
  const parsed = parseCourseCode(courseCode);

  // Only logged-in users can create posts.
  if (!userId) {
    return res.status(401).json({
      error: "You must be logged in to create a post."
    });
  }

  if (!parsed) {
    return res.status(400).json({
      error: "A valid course code is required."
    });
  }

  if (!title || !content || !tag) {
    return res.status(400).json({
      error: "Title, content, and tag are required."
    });
  }

  if (!ALLOWED_TAGS.includes(tag.trim())) {
    return res.status(400).json({
      error: `Invalid tag. Allowed tags: ${ALLOWED_TAGS.join(", ")}.`
    });
  }

  try {
    const courseLookup = await db.query(
      "SELECT course_id FROM courses WHERE subject = $1 AND course_number = $2",
      [parsed.subject, parsed.courseNumber]
    );

    if (courseLookup.rows.length === 0) {
      return res.status(404).json({
        error: "Course not found."
      });
    }

    const courseId = courseLookup.rows[0].course_id;

    // Restrict graduate-level posting outside the student's major.
    if (Number(parsed.courseNumber) > 5999) {

        const userLookup = await db.query(
            "SELECT major FROM users WHERE user_id = $1",
            [userId]
        );

        const major = userLookup.rows[0]?.major;

        const majorCode = await getMajorCode(major);

        if (majorCode !== parsed.subject) {
            return res.status(403).json({
                error: "You cannot post in graduate-level courses outside your major."
            });
        }
    }

    // New posts are visible and start at content version 1.
    const insertQuery = `
      INSERT INTO posts (title, content, tag, course_id, user_id)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;

    const result = await db.query(insertQuery, [
      title,
      content,
      tag,
      courseId,
      userId
    ]);

    res.status(201).json(result.rows[0]);

  } catch (error) {
    console.error("Error creating post:", error);

    res.status(500).json({
      error: "Internal server error."
    });
  }
}
router.post("/posts", createPost);


// 3. PATCH /posts/:id
async function updatePost(req, res) {
  const postId = req.params.id;
  const { title, content, tag } = req.body || {};
  const userId = req.session?.userId;

  if (!userId) {
    return res.status(401).json({
      error: "You must be logged in to edit a post."
    });
  }

  if (!/^\d+$/.test(postId) ||
      Number(postId) <= 0 ||
      Number(postId) > 2147483647) {
    return res.status(400).json({
      error: "Invalid post ID."
    });
  }

  if (
    typeof title !== "string" ||
    typeof content !== "string" ||
    typeof tag !== "string" ||
    !title.trim() ||
    !content.trim() ||
    !tag.trim()
  ) {
    return res.status(400).json({
      error: "Title, content, and tag are required."
    });
  }

  if (!ALLOWED_TAGS.includes(tag.trim())) {
    return res.status(400).json({
      error: `Invalid tag. Allowed tags: ${ALLOWED_TAGS.join(", ")}.`
    });
  }

  let client;

  try {
    client = await db.connect();

    await client.query("BEGIN");

    // Retrieve and lock the existing visible post.
    const existingPost = await client.query(`
      SELECT post_id, title, content, content_version
      FROM posts
      WHERE post_id = $1
        AND user_id = $2
        AND is_hidden = FALSE
      FOR UPDATE
    `, [postId, userId]);

    if (existingPost.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        error: "Post not found or you do not have permission to edit it."
      });
    }

    const oldPost = existingPost.rows[0];

    // Determine whether the analyzed content has changed.
    const contentChanged =
      oldPost.title !== title.trim() ||
      oldPost.content !== content.trim();

    // Update the post and increment its content version
    // only when the title or content changes.
    const result = await client.query(`
      UPDATE posts
      SET title = $1,
          content = $2,
          tag = $3,
          content_version = content_version +
            CASE
              WHEN $6::boolean THEN 1
              ELSE 0
            END,
          updated_at = CURRENT_TIMESTAMP
      WHERE post_id = $4
        AND user_id = $5
        AND is_hidden = FALSE
      RETURNING *
    `, [
      title.trim(),
      content.trim(),
      tag.trim(),
      postId,
      userId,
      contentChanged
    ]);

    // Reset outdated AI moderation results.
    if (contentChanged) {
      await client.query(`
        UPDATE reports
        SET ai_status = 'pending',
            ai_flagged = NULL,
            ai_categories = NULL,
            ai_category_scores = NULL,
            ai_model = NULL,
            ai_analyzed_at = NULL,
            ai_content_version = NULL
        WHERE post_id = $1
      `, [postId]);
    }

    await client.query("COMMIT");

    return res.status(200).json(result.rows[0]);

  } catch (error) {

    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Error updating post:", error);

    return res.status(500).json({
      error: "Internal server error."
    });

  } finally {

    if (client) {
      client.release();
    }
  }
}
router.patch("/posts/:id", updatePost);


// 4. DELETE /posts/:id
async function deletePost(req, res) {
  const postId = req.params.id;
  const userId = req.session?.userId;

  if (!userId) {
    return res.status(401).json({
      error: "You must be logged in to delete a post."
    });
  }

  try {
    // Preserve hidden posts for moderation.
    const result = await db.query(
      `DELETE FROM posts
       WHERE post_id = $1
         AND user_id = $2
         AND is_hidden = FALSE
       RETURNING post_id`,
      [postId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "Post not found or you do not have permission to delete it."
      });
    }

    res.status(200).json({
      message: "Post deleted successfully",
      post_id: postId
    });

  } catch (error) {
    console.error("Error deleting post:", error);

    res.status(500).json({
      error: "Internal server error."
    });
  }
}
router.delete("/posts/:id", deletePost);


// 5. GET /posts/:id/comments
async function getPostComments(req, res) {
  const postId = req.params.id;

  try {
    // Exclude comments belonging to hidden posts.
    const result = await db.query(
      `SELECT
         c.comment_id,
         c.post_id,
         c.user_id,
         c.content,
         c.created_at,
         u.email AS author_email
       FROM comments c
       JOIN users u ON c.user_id = u.user_id
       JOIN posts p ON c.post_id = p.post_id
       WHERE c.post_id = $1
         AND p.is_hidden = FALSE
       ORDER BY c.created_at ASC`,
      [postId]
    );

    res.status(200).json(result.rows);

  } catch (error) {
    console.error("Error fetching comments:", error);

    res.status(500).json({
      error: "Failed to load comments."
    });
  }
}
router.get("/posts/:id/comments", getPostComments);


// 6. POST /posts/:id/comments
async function createComment(req, res) {
  const postId = req.params.id;
  const userId = req.session?.userId;
  const { content } = req.body;

  if (!userId) {
    return res.status(401).json({
      error: "You must be logged in to comment."
    });
  }

  if (typeof content !== "string" || !content.trim()) {
    return res.status(400).json({
      error: "Comment cannot be empty."
    });
  }

  try {
    // Only allow comments on visible posts.
    const insertResult = await db.query(
      `INSERT INTO comments (post_id, user_id, content)
       SELECT p.post_id, $2, $3
       FROM posts p
       WHERE p.post_id = $1
         AND p.is_hidden = FALSE
       FOR UPDATE
       RETURNING comment_id, post_id, user_id,
                 content, created_at`,
      [postId, userId, content.trim()]
    );

    if (insertResult.rows.length === 0) {
      return res.status(404).json({
        error: "Post not found or unavailable."
      });
    }

    const userResult = await db.query(
      "SELECT email FROM users WHERE user_id = $1",
      [userId]
    );

    res.status(201).json({
      ...insertResult.rows[0],
      author_email: userResult.rows[0]?.email || "Unknown"
    });

  } catch (error) {
    if (error.code === "23503") {
      return res.status(404).json({
        error: "Post not found."
      });
    }

    console.error("Error creating comment:", error);

    res.status(500).json({
      error: "Internal server error."
    });
  }
}
router.post("/posts/:id/comments", createComment);


/*-------------------- AI MODERATION RESULTS --------------------*/

// Save AI results only if the analyzed content version
// still matches the current version of the post.
async function saveModerationResult(post, reportId, moderation) {
  let client;

  try {
    client = await db.connect();

    await client.query("BEGIN");

    // Lock the post before checking its content version.
    const currentPost = await client.query(`
      SELECT content_version
      FROM posts
      WHERE post_id = $1
      FOR UPDATE
    `, [post.post_id]);

    // The post was deleted or edited during AI analysis.
    if (
      currentPost.rows.length === 0 ||
      currentPost.rows[0].content_version !== post.content_version
    ) {
      await client.query("ROLLBACK");
      return false;
    }

    let result;

    if (moderation) {

      // Save successful AI moderation results.
      result = await client.query(`
        UPDATE reports
        SET ai_status = 'completed',
            ai_flagged = $1,
            ai_categories = $2::jsonb,
            ai_category_scores = $3::jsonb,
            ai_model = $4,
            ai_analyzed_at = $5,
            ai_content_version = $6
        WHERE report_id = $7
          AND post_id = $8
          AND ai_status = 'pending'
        RETURNING report_id
      `, [
        moderation.flagged,
        JSON.stringify(moderation.categories),
        JSON.stringify(moderation.category_scores),
        moderation.model,
        moderation.analyzed_at,
        post.content_version,
        reportId,
        post.post_id
      ]);

    } else {

      // Record a failed AI request only if the post
      // has not changed since analysis began.
      result = await client.query(`
        UPDATE reports
        SET ai_status = 'failed',
            ai_flagged = NULL,
            ai_categories = NULL,
            ai_category_scores = NULL,
            ai_model = NULL,
            ai_analyzed_at = NULL,
            ai_content_version = NULL
        WHERE report_id = $1
          AND post_id = $2
          AND ai_status = 'pending'
        RETURNING report_id
      `, [
        reportId,
        post.post_id
      ]);
    }

    await client.query("COMMIT");

    return result.rowCount > 0;

  } catch (error) {

    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    throw error;

  } finally {

    if (client) {
      client.release();
    }
  }
}


/*-------------------- REPORT POST --------------------*/

// POST /posts/:id/report
router.post("/posts/:id/report", async (req, res) => {
  const postId = req.params.id;
  const userId = req.session?.userId;
  const { reason, customReason } = req.body || {};

  // Only logged-in users can report posts.
  if (!userId) {
    return res.status(401).json({
      error: "You must be logged in to report a post."
    });
  }

  // Validate the post ID.
  if (!/^\d+$/.test(postId) ||
      Number(postId) <= 0 ||
      Number(postId) > 2147483647) {
    return res.status(400).json({
      error: "Invalid post ID."
    });
  }

  // Validate preset reason or "Other" explanation 
  if (!reason || !ALLOWED_REPORT_REASONS.includes(reason)) {
    return res.status(400).json({
      error: "Please select a valid report reason."
    });
  }

  let finalReason = reason;
  if (reason === "Other") {
    if (typeof customReason !== "string" || !customReason.trim() || customReason.trim().length > 1000) {
      return res.status(400).json({
        error: "Please enter an explanation of 1 to 1000 characters when selecting 'Other'."
      });
    }
    finalReason = `Other: ${customReason.trim()}`;
  }

  let client;
  let post;
  let report;
  let postHidden = false;

  try {
    client = await db.connect();
    await client.query("BEGIN");

    // Retrieve and lock the visible post.
    const postResult = await client.query(`
      SELECT
        post_id,
        user_id,
        title,
        content,
        content_version
      FROM posts
      WHERE post_id = $1
        AND is_hidden = FALSE
      FOR UPDATE
    `, [postId]);

    if (postResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        error: "Post not found or unavailable."
      });
    }

    post = postResult.rows[0];

    // Prevent users from reporting their own post
    if (post.user_id === userId) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        error: "You cannot report your own post."
      });
    }

    // Prevent duplicate pending reports 
    const existingReport = await client.query(`
      SELECT report_id
      FROM reports
      WHERE post_id = $1
        AND reported_by = $2
        AND status = 'pending'
    `, [postId, userId]);

    if (existingReport.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        error: "You have already reported this post."
      });
    }

    // Save the report before performing AI analysis.
    const reportResult = await client.query(`
      INSERT INTO reports (
        post_id,
        reported_by,
        reason,
        status,
        ai_status
      )
      VALUES ($1, $2, $3, 'pending', 'pending')
      RETURNING report_id, status
    `, [
      postId,
      userId,
      finalReason
    ]);

    report = reportResult.rows[0];

    // Auto-hide post once pending reports reach threshold 
    const countResult = await client.query(`
      SELECT COUNT(DISTINCT reported_by)::int AS pending_count
      FROM reports
      WHERE post_id = $1
        AND status = 'pending'
    `, [postId]);

    if (countResult.rows[0].pending_count === REPORT_HIDE_THRESHOLD) {
      await client.query(`
        UPDATE posts
        SET is_hidden = TRUE
        WHERE post_id = $1
      `, [postId]);
      postHidden = true;
    }

    await client.query("COMMIT");

  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    if (
      error.code === "23505" &&
      error.constraint === "unique_pending_post_reporter"
    ) {
      return res.status(409).json({
        error: "You have already reported this post."
      });
    }

    console.error("Error submitting report:", error);

    return res.status(500).json({
      error: "Unable to submit report."
    });

  } finally {
    if (client) {
      client.release();
    }
  }

  // Perform AI moderation after saving the report.
  let moderation = null;

  try {
    moderation = await moderatePost(
      post.title,
      post.content
    );
  } catch (error) {
    console.error("AI moderation failed:", error.message);
  }

  try {
    await saveModerationResult(
      post,
      report.report_id,
      moderation
    );
  } catch (error) {
    console.error(
      "Unable to save AI moderation result:",
      error.message
    );
  }

  const latestPost = await db.query(
    "SELECT is_hidden FROM posts WHERE post_id = $1",
    [postId]
  );

  if (latestPost.rows.length > 0) {
    postHidden = latestPost.rows[0].is_hidden;
  }

  return res.status(201).json({
    message: postHidden
      ? "Post reported and automatically hidden due to multiple reports."
      : "Post reported successfully.",
    report_id: report.report_id,
    status: report.status,
    postHidden
  });
});

router.getPostsByCourse = getPostsByCourse;
router.createPost = createPost;
router.updatePost = updatePost;
router.deletePost = deletePost;
router.getPostComments = getPostComments;
router.createComment = createComment;

module.exports = router;
