
const express = require("express"); // import express
const router = express.Router(); // express router for organization

const { validateCourses } = require("../scrapeCourses"); // importing validation functions from scrapeCourses.js
const db = require("../db"); // Neon database connection

let storedSubjects = []
let lastFetched = 0; 

// GET to /api/courses/subjects
router.get("/subjects", async (req, res) => {
    try { 
        const result = await db.query ( 
            `SELECT DISTINCT subject
            FROM courses
            ORDER BY subject`
        );
        res.json(result.rows);
    }

    catch (error) {
        console.error("Failed to fetch subjects:", error); 
        
        res.status(500).json({
            error: "Failed to fetch subjects"
        });
    }
})






////GET request to /validate endpoint to use this function 
router.get("/validate", async (req, res) => {
    const { subject, number } = req.query; // get subject and course number from database

    // make sure inputs given
    if (typeof subject !== "string" ||
        typeof number !== "string") {
        return res.status(400).json({
            error: "Subject and course number are required"
        });
    }

    const subjectAbbr = subject.trim().toUpperCase();
    const courseNumber = number.trim();
    //clean inputs


    // Accept any alphabetic subject abbreviation (2-5 letters)
if (!/^[A-Z]{2,5}$/.test(subjectAbbr) ||
    !/^\d{4}$/.test(courseNumber)) {
    return res.status(400).json({
        error: "Invalid subject or course number format"
    });
}

    //call validation function js waites till finished
    try {
        const isValid = await validateCourses(
            subjectAbbr, // call function with these two parameters
            courseNumber
        );

        res.json({
            subject: subjectAbbr,
            courseNumber: courseNumber,
            valid: isValid // this basically says true and false
        });

    } catch (error) {
        console.error("Course validation failed:", error);

        res.status(500).json({
            error: "Unable to validate course" // happens if there is an error. neon is down. wayne state catalog is down etc;
        });
    }
});

router.get("/:code", async (req, res) => {
    try{
        const courseCode = req.params.code.trim();
        const parts = courseCode.split(/\s+/);
        const subject = parts[0];
        const courseNumber = parts.slice(1).join(" ");

        const query = `
            SELECT course_id, subject, course_number, course_name, credits
            FROM courses
            WHERE UPPER(subject) = UPPER($1) AND UPPER(course_number) = UPPER($2)
            LIMIT 1
        `;
        const result = await db.query(query, [subject, courseNumber]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Course not found" });
        }
        res.json(result.rows[0]);
    } catch (error) {
        console.error("Failed to fetch course details:", error);
        res.status(500).json({ error: "Failed to fetch course details" });
    }
});

//retrieves rating 
router.get("/:code/rating", async (req, res) => {
    const [subject, courseNumber] =
        req.params.code.trim().toUpperCase().split(/\s+/);

    const userId = req.session?.userId || null;

    try {
        const result = await db.query(`
            SELECT
                ROUND(AVG(r.rating), 1)::float AS average_rating,
                COUNT(r.rating)::int AS rating_count,
                MAX(r.rating) FILTER (
                    WHERE r.user_id = $3
                ) AS user_rating
            FROM courses c
            LEFT JOIN course_ratings r
                ON c.course_id = r.course_id
            WHERE c.subject = $1
                AND c.course_number = $2
            GROUP BY c.course_id
        `, [subject, courseNumber, userId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Course not found"
            });
        }

        res.set("Cache-Control", "no-store");
        res.json(result.rows[0]);

    } catch (error) {
        console.error("Failed to retrieve ratings:", error);

        res.status(500).json({
            error: "Failed to retrieve ratings"
        });
    }
});

//stores rating whether new or updating.
router.put("/:code/rating", async (req, res) => {
    const userId = req.session?.userId;
    const { rating } = req.body;

    if (!userId) {
        return res.status(401).json({
            error: "You must be logged in to rate a course"
        });
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({
            error: "Rating must be between 1 and 5"
        });
    }

    const [subject, courseNumber] =
        req.params.code.trim().toUpperCase().split(/\s+/);

    try {
        const result = await db.query(`
            INSERT INTO course_ratings
                (user_id, course_id, rating)
            SELECT $1, course_id, $2
            FROM courses
            WHERE subject = $3
                AND course_number = $4
            ON CONFLICT (user_id, course_id)
            DO UPDATE SET
                rating = EXCLUDED.rating,
                updated_at = CURRENT_TIMESTAMP
            RETURNING rating
        `, [userId, rating, subject, courseNumber]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Course not found"
            });
        }

        res.json({
            message: "Rating saved successfully"
        });

    } catch (error) {
        console.error("Failed to save rating:", error);

        res.status(500).json({
            error: "Failed to save rating"
        });
    }
});

module.exports = router;
