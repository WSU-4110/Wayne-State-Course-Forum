const request = require("supertest");
const express = require("express");

jest.mock("../db", () => ({
  connect: jest.fn(),
  query: jest.fn()
}));

jest.mock("../services/aiModeration", () => ({
  moderatePost: jest.fn().mockResolvedValue(null)
}));

const db = require("../db");
const postsRouter = require("../routes/posts");

function createAppWithUser(userId) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = { userId };
    next();
  });
  app.use("/api", postsRouter);
  return app;
}

describe("POST /api/posts/:id/report - visibility threshold", () => {
  let mockClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient = {
      query: jest.fn(),
      release: jest.fn()
    };
    db.connect.mockResolvedValue(mockClient);
  });

  test("keeps post visible after 2 unique reports and hides it after the 3rd", async () => {
    const postId = 42;
    let isHidden = false;

    function setupReportQueries(uniqueReporterCount) {
      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rows: [{ post_id: postId, user_id: 99, title: "Test", content: "Body", content_version: 1 }]
        }) // SELECT post FOR UPDATE
        .mockResolvedValueOnce({ rows: [] }) // SELECT existing pending report
        .mockResolvedValueOnce({ rows: [{ report_id: uniqueReporterCount, status: "pending" }] }) // INSERT report
        .mockResolvedValueOnce({ rows: [{ pending_count: uniqueReporterCount }] }); // COUNT(DISTINCT reported_by)

      if (uniqueReporterCount === 3) {
        mockClient.query.mockResolvedValueOnce({}); // UPDATE posts SET is_hidden = TRUE
        isHidden = true;
      }

      mockClient.query.mockResolvedValueOnce({}); // COMMIT
      db.query.mockResolvedValueOnce({ rows: [{ is_hidden: isHidden }] }); // Post-AI is_hidden re-check
    }

    // 2nd unique report -> post remains visible
    setupReportQueries(2);
    const secondRes = await request(createAppWithUser(102))
      .post(`/api/posts/${postId}/report`)
      .send({ reason: "Spam or misleading" });

    expect(secondRes.statusCode).toBe(201);
    expect(secondRes.body.postHidden).toBe(false);

    // 3rd unique report -> post becomes hidden
    setupReportQueries(3);
    const thirdRes = await request(createAppWithUser(103))
      .post(`/api/posts/${postId}/report`)
      .send({ reason: "Spam or misleading" });

    expect(thirdRes.statusCode).toBe(201);
    expect(thirdRes.body.postHidden).toBe(true);
  });
});