const express = require('express');
const router = express.Router();
const db = require('../db');
const requireAdmin = require('../middleware/requireAdmin');
const { moderatePost } = require('../services/aiModeration');

// Protect all administrator routes.
router.use(requireAdmin);

// Validate PostgreSQL integer IDs.
function validId(id) {
    return /^\d+$/.test(id) &&
        Number(id) > 0 &&
        Number(id) <= 2147483647;
}

/*-------------------- WEBSITE STATISTICS --------------------*/
//gets all stats!
router.get('/stats', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                (SELECT COUNT(*) FROM users)::int AS total_users,
                (SELECT COUNT(*) FROM courses)::int AS total_courses,
                (SELECT COUNT(*) FROM posts)::int AS total_posts,
                (SELECT COUNT(*) FROM comments)::int AS total_comments,
                (SELECT COUNT(*) FROM users
                    WHERE email_verified = TRUE)::int AS verified_users,
                (SELECT COUNT(*) FROM users
                    WHERE email_verified = FALSE)::int AS unverified_users
        `);

        return res.status(200).json(result.rows[0]);

    } catch (error) {
        console.error("Error retrieving statistics:", error);

        return res.status(500).json({
            message: "Unable to retrieve statistics."
        });
    }
});

/*-------------------- GET ALL REPORTS --------------------*/

router.get('/reports', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                r.report_id,
                r.post_id,
                r.reported_by,
                r.reason,
                r.status,
                r.created_at,
                r.reviewed_by,
                r.reviewed_at,
                r.ai_status,
                r.ai_flagged,
                r.ai_categories,
                r.ai_category_scores,
                r.ai_model,
                r.ai_analyzed_at,
                r.ai_content_version,
                p.content_version,
                p.title,
                p.content,
                p.is_hidden,
                author.email AS author_email,
                reporter.email AS reporter_email
            FROM reports r
            JOIN posts p
                ON r.post_id = p.post_id
            JOIN users author
                ON p.user_id = author.user_id
            JOIN users reporter
                ON r.reported_by = reporter.user_id
            ORDER BY
                CASE WHEN r.status = 'pending'
                    THEN 0 ELSE 1 END,
                r.created_at DESC
        `);

        return res.status(200).json(result.rows);

    } catch (error) {
        console.error("Error retrieving reports:", error);

        return res.status(500).json({
            message: "Unable to retrieve reports."
        });
    }
});


/*-------------------- AI MODERATION --------------------*/

router.post('/reports/:reportId/moderate', async (req, res) => {
    const reportId = req.params.reportId;

    if (!validId(reportId)) {
        return res.status(400).json({
            message: "Invalid report ID."
        });
    }

    let client;

    try {
        // Retrieve the reported post and its current content version.
        const result = await db.query(`
            SELECT
                r.report_id,
                p.post_id,
                p.title,
                p.content,
                p.content_version
            FROM reports r
            JOIN posts p
                ON r.post_id = p.post_id
            WHERE r.report_id = $1
        `, [reportId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Report not found."
            });
        }

        const post = result.rows[0];

        let moderation = null;

        try {
            // Analyze the post using the AI moderation service.
            // Do not hold a database lock during the API request.
            moderation = await moderatePost(
                post.title,
                post.content
            );

        } catch (error) {
            console.error("AI moderation error:", error.message);
        }

        client = await db.connect();

        await client.query("BEGIN");

        // Lock the post before checking its current version.
        const currentPost = await client.query(`
            SELECT content_version
            FROM posts
            WHERE post_id = $1
            FOR UPDATE
        `, [post.post_id]);

        // Prevent outdated AI results from being saved.
        if (
            currentPost.rows.length === 0 ||
            currentPost.rows[0].content_version !==
                post.content_version
        ) {
            await client.query("ROLLBACK");

            return res.status(409).json({
                message:
                    "The reported post changed or was removed. Please refresh and try again."
            });
        }

        // Verify that the report still exists.
        const currentReport = await client.query(`
            SELECT *
            FROM reports
            WHERE report_id = $1
                AND post_id = $2
            FOR UPDATE
        `, [
            reportId,
            post.post_id
        ]);

        if (currentReport.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Report not found."
            });
        }

        // Handle unsuccessful AI moderation requests.
        if (!moderation) {

            const existingReport = currentReport.rows[0];

            // Preserve an existing valid AI result if a retry fails.
            if (
                existingReport.ai_status === 'completed' &&
                existingReport.ai_content_version ===
                    post.content_version
            ) {
                await client.query("COMMIT");

                return res.status(502).json({
                    message:
                        "AI moderation retry failed. The previous valid result was preserved.",
                    ai_status: "completed"
                });
            }

            // Record the failure without changing the report status.
            await client.query(`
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
            `, [
                reportId,
                post.post_id
            ]);

            await client.query("COMMIT");

            return res.status(502).json({
                message: "AI moderation failed. Please try again.",
                ai_status: "failed"
            });
        }

        // Save AI results for the verified content version.
        const updated = await client.query(`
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
            RETURNING *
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

        await client.query("COMMIT");

        return res.status(200).json({
            message: "AI moderation completed successfully.",
            report: updated.rows[0]
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Error processing AI moderation:", error);

        return res.status(500).json({
            message: "Unable to process AI moderation."
        });

    } finally {

        if (client) {
            client.release();
        }
    }
});


/*-------------------- DISMISS REPORT --------------------*/

router.patch('/reports/:reportId/dismiss', async (req, res) => {
    const reportId = req.params.reportId;
    const adminId = req.admin.user_id;

    if (!validId(reportId)) {
        return res.status(400).json({
            message: "Invalid report ID."
        });
    }

    try {
        const result = await db.query(`
            UPDATE reports
            SET status = 'dismissed',
                reviewed_by = $1,
                reviewed_at = NOW()
            WHERE report_id = $2
                AND status = 'pending'
            RETURNING *
        `, [adminId, reportId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Pending report not found."
            });
        }

        return res.status(200).json({
            message: "Report dismissed successfully.",
            report: result.rows[0]
        });

    } catch (error) {
        console.error("Error dismissing report:", error);

        return res.status(500).json({
            message: "Unable to dismiss report."
        });
    }
});


/*-------------------- HIDE POST --------------------*/

router.patch('/posts/:postId/hide', async (req, res) => {
    const postId = req.params.postId;
    const adminId = req.admin.user_id;

    if (!validId(postId)) {
        return res.status(400).json({
            message: "Invalid post ID."
        });
    }

    let client;

    try {
        client = await db.connect();

        await client.query("BEGIN");

        // Lock the post to coordinate with report submission
        // and AI moderation operations.
        const existingPost = await client.query(`
            SELECT post_id
            FROM posts
            WHERE post_id = $1
            FOR UPDATE
        `, [postId]);

        if (existingPost.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Post not found."
            });
        }

        // Hide the reported post.
        const hiddenPost = await client.query(`
            UPDATE posts
            SET is_hidden = TRUE
            WHERE post_id = $1
            RETURNING *
        `, [postId]);

        // Resolve all pending reports for the hidden post.
        const resolvedReports = await client.query(`
            UPDATE reports
            SET status = 'resolved',
                reviewed_by = $1,
                reviewed_at = NOW()
            WHERE post_id = $2
                AND status = 'pending'
            RETURNING report_id
        `, [
            adminId,
            postId
        ]);

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Post hidden successfully.",
            post: {
                ...hiddenPost.rows[0],
                resolved_report_count: resolvedReports.rowCount
            }
        });

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Error hiding post:", error);

        return res.status(500).json({
            message: "Unable to hide post."
        });

    } finally {

        if (client) {
            client.release();
        }
    }
});


/*-------------------- RESTORE POST --------------------*/

router.patch('/posts/:postId/restore', async (req, res) => {
    const postId = req.params.postId;

    if (!validId(postId)) {
        return res.status(400).json({
            message: "Invalid post ID."
        });
    }

    try {
        const result = await db.query(`
            UPDATE posts
            SET is_hidden = FALSE
            WHERE post_id = $1
                AND is_hidden = TRUE
            RETURNING *
        `, [postId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Hidden post not found."
            });
        }

        return res.status(200).json({
            message: "Post restored successfully.",
            post: result.rows[0]
        });

    } catch (error) {
        console.error("Error restoring post:", error);

        return res.status(500).json({
            message: "Unable to restore post."
        });
    }
});


module.exports = router;
