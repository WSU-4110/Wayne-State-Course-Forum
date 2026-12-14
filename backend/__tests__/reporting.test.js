jest.mock("../db", () => ({
  connect: jest.fn(),
  query: jest.fn()
}));

jest.mock("../services/aiModeration", () => ({
  moderatePost: jest.fn().mockResolvedValue(null)
}));

const db = require("../db");
const postsRouter = require("../routes/posts");

// Grab the POST /posts/:id/report handler directly from the Express router
const reportLayer = postsRouter.stack.find(
  (layer) => layer.route && layer.route.path === "/posts/:id/report" && layer.route.methods.post
);
const reportPostHandler = reportLayer.route.stack[0].handle;

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status: jest.fn(function (code) {
      this.statusCode = code;
      return this;
    }),
    json: jest.fn(function (payload) {
      this.body = payload;
      return this;
    })
  };
}

describe("POST /api/posts/:id/report - visibility threshold", () => {
  let mockClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient = {
      query: jest.fn(),
      release: jest.fn()
    };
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

      // Mock the second db.connect() inside saveModerationResult
      const aiClient = {
        query: jest.fn()
          .mockResolvedValueOnce({}) // BEGIN
          .mockResolvedValueOnce({ rows: [{ content_version: 1 }] }) // SELECT content_version
          .mockResolvedValueOnce({ rowCount: 1 }) // UPDATE reports ai_status = 'failed'
          .mockResolvedValueOnce({}), // COMMIT
        release: jest.fn()
      };

      db.connect
        .mockResolvedValueOnce(mockClient)
        .mockResolvedValueOnce(aiClient);

      db.query.mockResolvedValueOnce({ rows: [{ is_hidden: isHidden }] }); // Post-AI is_hidden re-check
    }

    // 2nd unique report -> post remains visible
    setupReportQueries(2);
    const secondReq = {
      params: { id: String(postId) },
      session: { userId: 102 },
      body: { reason: "Spam or misleading" }
    };
    const secondRes = createMockRes();
    await reportPostHandler(secondReq, secondRes);

    expect(secondRes.statusCode).toBe(201);
    expect(secondRes.body.postHidden).toBe(false);

    // 3rd unique report -> post becomes hidden
    setupReportQueries(3);
    const thirdReq = {
      params: { id: String(postId) },
      session: { userId: 103 },
      body: { reason: "Spam or misleading" }
    };
    const thirdRes = createMockRes();
    await reportPostHandler(thirdReq, thirdRes);

    expect(thirdRes.statusCode).toBe(201);
    expect(thirdRes.body.postHidden).toBe(true);
  });
});