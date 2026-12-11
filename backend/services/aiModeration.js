// AI moderation service for reported posts.
// Uses the OpenAI Moderation API.

async function moderatePost(title, content) {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
        throw new Error("OpenAI API key is not configured.");
    }

    const response = await fetch(
        "https://api.openai.com/v1/moderations",
        {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "omni-moderation-latest",
                input: `${title}\n\n${content}`
            }),
            signal: AbortSignal.timeout(10000)
        }
    );

    if (!response.ok) {
        throw new Error(
            `AI moderation failed: HTTP ${response.status}`
        );
    }

    const data = await response.json();
    const result = data.results?.[0];

    if (!result || typeof result.flagged !== "boolean") {
        throw new Error("Invalid AI moderation response.");
    }

    return {
        flagged: result.flagged,
        categories: result.categories,
        category_scores: result.category_scores,
        model: data.model,
        analyzed_at: new Date().toISOString()
    };
}

module.exports = { moderatePost };
