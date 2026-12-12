
const express = require('express');
const router = express.Router();
const db = require('../db');
const { moderatePost } = require('../services/aiModeration');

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


// GET /posts?course=CSC+4110
router.get("/posts", async (req, res) => {
  const courseCode = req.query.course;
  const parsed = parseCourseCode(courseCode);

  if (!parsed) {
    return res.status(400).json({
      error: "A valid course query parameter is required."
    });
  }

  try {
    // Sprint 3: Exclude hidden posts
    const query = `
      SELECT
        p.post_id,
        p.user_id,
        p.title,
        p.content,
        p.tag,
        p.created_at,
        p.updated_at,
        u.email AS author_email
      FROM posts p
      JOIN courses c ON p.course_id = c.course_id
      JOIN users u ON p.user_id = u.user_id
      WHERE c.subject = $1
        AND c.course_number = $2
        AND p.is_hidden = FALSE
      ORDER BY p.created_at DESC;
    `;

    const result = await db.query(query, [
      parsed.subject,
      parsed.courseNumber
    ]);

    res.status(200).json(result.rows);

  } catch (error) {
    console.error("Error fetching posts:", error);

    res.status(500).json({
      error: "Internal server error."
    });
  }
});


// POST /posts
router.post("/posts", async (req, res) => {
  const { title, content, tag, courseCode } = req.body;
  const userId = req.session.userId;
  const parsed = parseCourseCode(courseCode);

  // Only logged-in users can create posts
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

    // New posts are visible by default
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
});


// PATCH /posts/:id
router.patch("/posts/:id", async (req, res) => {
  const postId = req.params.id;
  const { title, content, tag } = req.body || {};
  const userId = req.session.userId;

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

  let client;

  try {
    client = await db.connect();

    await client.query("BEGIN");

    // Retrieve and lock the existing visible post.
    const existingPost = await client.query(`
      SELECT post_id, title, content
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

    // Check whether the analyzed content has changed.
    const contentChanged =
      oldPost.title !== title.trim() ||
      oldPost.content !== content.trim();

    // Update the post.
    const result = await client.query(`
      UPDATE posts
      SET title = $1,
          content = $2,
          tag = $3,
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
      userId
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
            ai_analyzed_at = NULL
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
});


// DELETE /posts/:id
router.delete("/posts/:id", async (req, res) => {
  const postId = req.params.id;
  const userId = req.session.userId;

  if (!userId) {
    return res.status(401).json({
      error: "You must be logged in to delete a post."
    });
  }

  try {
    // Sprint 3: Preserve hidden posts for moderation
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
});


// GET /posts/:id/comments
router.get("/posts/:id/comments", async (req, res) => {
  const postId = req.params.id;

  try {
    // Sprint 3: Exclude comments belonging to hidden posts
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
});


// POST /posts/:id/comments
router.post("/posts/:id/comments", async (req, res) => {
  const postId = req.params.id;
  const userId = req.session.userId;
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
    // Sprint 3: Only allow comments on visible posts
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
});

/*-------------------- REPORT POST --------------------*/

// POST /posts/:id/report
router.post("/posts/:id/report", async (req, res) => {
    const postId = req.params.id;
    const userId = req.session.userId;
    const { reason } = req.body || {};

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

    // Validate the report reason.
    if (typeof reason !== "string" ||
        !reason.trim() ||
        reason.trim().length > 1000) {
        return res.status(400).json({
            error: "A report reason of 1 to 1000 characters is required."
        });
    }

    let client;
    let post;
    let report;

    try {
        client = await db.connect();
        await client.query("BEGIN");

        // Retrieve and lock the visible post.
        const postResult = await client.query(`
            SELECT post_id, title, content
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

        // Prevent duplicate pending reports.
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
            reason.trim()
        ]);

        report = reportResult.rows[0];

        await client.query("COMMIT");

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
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
    try {
        const moderation = await moderatePost(
            post.title,
            post.content
        );

        // Save AI results if the post has not changed.
        await db.query(`
            UPDATE reports r
            SET ai_status = 'completed',
                ai_flagged = $1,
                ai_categories = $2::jsonb,
                ai_category_scores = $3::jsonb,
                ai_model = $4,
                ai_analyzed_at = $5
            FROM posts p
            WHERE r.report_id = $6
                AND r.post_id = p.post_id
                AND p.title = $7
                AND p.content = $8
                AND r.ai_status = 'pending'
        `, [
            moderation.flagged,
            JSON.stringify(moderation.categories),
            JSON.stringify(moderation.category_scores),
            moderation.model,
            moderation.analyzed_at,
            report.report_id,
            post.title,
            post.content
        ]);

    } catch (error) {
        console.error("AI moderation failed:", error.message);

        // Preserve the report if AI analysis fails.
        try {
            await db.query(`
                UPDATE reports
                SET ai_status = 'failed'
                WHERE report_id = $1
                    AND ai_status = 'pending'
            `, [report.report_id]);

        } catch (dbError) {
            console.error(
                "Unable to update AI status:",
                dbError.message
            );
        }
    }

    return res.status(201).json({
        message: "Post reported successfully.",
        report_id: report.report_id,
        status: report.status
    });
});

module.exports = router;
