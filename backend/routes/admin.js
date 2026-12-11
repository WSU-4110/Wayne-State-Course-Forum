const express = require('express');
const router = express.Router();
const db = require('../db');
const requireAdmin = require('../middleware/requireAdmin');
const { moderatePost } = require('../services/aiModeration');

// Protect all administrator routes
router.use(requireAdmin);

// Validate PostgreSQL integer IDs
function validId(id) {
    return /^\d+$/.test(id) &&
        Number(id) > 0 &&
        Number(id) <= 2147483647;
}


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

    try {
        // Retrieve the reported post.
        const result = await db.query(`
            SELECT
                r.report_id,
                p.title,
                p.content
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

        let moderation;

        try {
            // Analyze the post using the AI moderation service.
            moderation = await moderatePost(
                post.title,
                post.content
            );

        } catch (error) {
            console.error("AI moderation error:", error.message);

            // Record the failure without changing the report status.
            await db.query(`
                UPDATE reports
                SET ai_status = 'failed',
                    ai_flagged = NULL,
                    ai_categories = NULL,
                    ai_category_scores = NULL,
                    ai_model = NULL,
                    ai_analyzed_at = NULL
                WHERE report_id = $1
            `, [reportId]);

            return res.status(502).json({
                message: "AI moderation failed. Please try again.",
                ai_status: "failed"
            });
        }

        // Save the results only if the post content is unchanged.
        const updated = await db.query(`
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
            RETURNING r.*
        `, [
            moderation.flagged,
            JSON.stringify(moderation.categories),
            JSON.stringify(moderation.category_scores),
            moderation.model,
            moderation.analyzed_at,
            reportId,
            post.title,
            post.content
        ]);

        if (updated.rows.length === 0) {
            return res.status(409).json({
                message: "The reported post changed or was removed. Please refresh and try again."
            });
        }

        return res.status(200).json({
            message: "AI moderation completed successfully.",
            report: updated.rows[0]
        });

    } catch (error) {
        console.error("Error processing AI moderation:", error);

        return res.status(500).json({
            message: "Unable to process AI moderation."
        });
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

    try {
        // Hide the post and resolve its pending reports
        // in one atomic database statement.
        const result = await db.query(`
            WITH hidden_post AS (
                UPDATE posts
                SET is_hidden = TRUE
                WHERE post_id = $1
                RETURNING *
            ),
            resolved_reports AS (
                UPDATE reports
                SET status = 'resolved',
                    reviewed_by = $2,
                    reviewed_at = NOW()
                WHERE post_id IN (
                    SELECT post_id FROM hidden_post
                )
                AND status = 'pending'
                RETURNING report_id
            )
            SELECT hidden_post.*,
                (
                    SELECT COUNT(*)::integer
                    FROM resolved_reports
                ) AS resolved_report_count
            FROM hidden_post
        `, [postId, adminId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Post not found."
            });
        }

        return res.status(200).json({
            message: "Post hidden successfully.",
            post: result.rows[0]
        });

    } catch (error) {
        console.error("Error hiding post:", error);

        return res.status(500).json({
            message: "Unable to hide post."
        });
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
