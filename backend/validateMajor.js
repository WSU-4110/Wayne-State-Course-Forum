const axios = require("axios");
const cheerio = require("cheerio");


const PROGRAMS_URL = "https://bulletins.wayne.edu/programs/";
const CACHE_DURATION = 24 * 60 * 60 * 1000;

let programs = new Map();
let lastUpdated = 0;
const CURRICULA_URL =
    "https://bulletins.wayne.edu/academic-curricula/";

let majorCodes = new Map();
let majorCodesLastUpdated = 0;

//fixes 
function normalizeMajor(major) {
    return major.trim().toLowerCase().replace(/\s+/g, " ");
}

// Retrieve valid WSU majors.
async function getPrograms() {

    // Use cache major
    if (programs.size > 0 &&
        Date.now() - lastUpdated < CACHE_DURATION) {
        return programs;
    }

    const response = await axios.get(PROGRAMS_URL, {
        timeout: 10000
    });

    const $ = cheerio.load(response.data);
    const newPrograms = new Map();

    $("li a").each((index, element) => {
        const text = $(element).text().trim();
        const match = text.match(/^(.+?)\s+\(([^)]+)\)$/);

        if (!match) return;

        const name = match[1].trim();
        const degree = match[2];

        // program abbreviations
        if (!/^(?:B\.|M\.|Ph\.D\.|Ed\.D\.|D\.|J\.D\.|Au\.D\.|Pharm\.D\.)/.test(degree)) {
            return;
        }

        newPrograms.set(normalizeMajor(name), name);
    });

    if (newPrograms.size === 0) {
        throw new Error("Unable to retrieve WSU majors.");
    }

    programs = newPrograms;
    lastUpdated = Date.now();

    return programs;
}

// Check whether the user's major is valid.
async function validateMajor(major) {

    if (typeof major !== "string" || !major.trim()) {
        return null;
    }

    const validPrograms = await getPrograms();

    return validPrograms.get(normalizeMajor(major)) || null;
}

async function getMajorCode(major) {

    if (typeof major !== "string" || !major.trim()) {
        return null;
    }

    // Refresh the cache if empty or expired.
    if (majorCodes.size === 0 ||
        Date.now() - majorCodesLastUpdated >= CACHE_DURATION) {

        const response = await axios.get(CURRICULA_URL, {
            timeout: 10000
        });

        const $ = cheerio.load(response.data);
        const newMajorCodes = new Map();

        $("table tr").each((index, element) => {

            const columns = $(element).find("td");

            if (columns.length < 8) return;

            const code = columns.eq(4).text()
                .trim().toUpperCase();

            const name = columns.eq(5).text().trim();

            if (!code || !name) return;

            const key = normalizeMajor(name);

            if (newMajorCodes.has(key) &&
                newMajorCodes.get(key) !== code) {
                newMajorCodes.set(key, null);
            } else {
                newMajorCodes.set(key, code);
            }
        });

        if (newMajorCodes.size === 0) {
            throw new Error("Unable to retrieve major codes.");
        }

        majorCodes = newMajorCodes;
        majorCodesLastUpdated = Date.now();
    }

    return majorCodes.get(normalizeMajor(major)) || null;
}


module.exports = validateMajor;
module.exports.normalizeMajor = normalizeMajor;
module.exports.getMajorCode = getMajorCode;