
const pool = require('../db');

// Sprint 3: Administrator authorization middleware
async function requireAdmin(req, res, next) {

    // Check whether the user is logged in
    if (!req.session?.userId) {
        return res.status(401).json({
            message: "You must be logged in."
        });
    }

    try {
        // Retrieve the user's current role from the database
        const result = await pool.query(
            `SELECT user_id, role, email_verified
             FROM users
             WHERE user_id = $1`,
            [req.session.userId]
        );

        // Check whether the user exists
        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "User not found."
            });
        }

        const user = result.rows[0];

        // Restrict access to verified administrators
        if (user.role !== 'admin' || !user.email_verified) {
            return res.status(403).json({
                message: "Administrator access required."
            });
        }

        // Store authorized administrator information
        req.admin = {
            user_id: user.user_id,
            role: user.role
        };

        // Allow the administrator to continue
        next();

    } catch (error) {
        console.error("Administrator authorization error:", error);

        return res.status(500).json({
            message: "Unable to verify administrator permissions."
        });
    }
}

module.exports = requireAdmin;
