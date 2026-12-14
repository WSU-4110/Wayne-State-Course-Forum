// Unit tests for PostService.createPost()
const { PostService } = require("../../frontend/js/courseForumFacade");

describe("PostService.createPost()", () => {
  let service;

  beforeEach(() => {
    service = new PostService();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    delete global.fetch;
  });

  test("returns the saved post when it works", async () => {
    const saved = { id: 7, title: "Go to office hours", tag: "Tip" };
    fetch.mockResolvedValue({ ok: true, json: async () => saved });

    const result = await service.createPost("CSC 4110", "Go to office hours", "Tip", "It helps a lot.");

    expect(result).toEqual(saved);
  });

  test("sends a POST with the login cookie and the post as JSON", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({}) });

    await service.createPost("CSC 4110", "My title", "Workload", "My text");

    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe("https://wayne-state-course-forum.onrender.com/api/posts");
    expect(options.method).toBe("POST");
    expect(options.credentials).toBe("include");
    expect(options.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(options.body)).toEqual({
      courseCode: "CSC 4110",
      title: "My title",
      tag: "Workload",
      content: "My text"
    });
  });

  test("throws the server's error message (for example: not logged in)", async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: "You must be logged in to post" })
    });

    await expect(
      service.createPost("CSC 4110", "Title", "Tip", "Text")
    ).rejects.toThrow("You must be logged in to post");
  });

  test("throws a default message when the server gives no reason", async () => {
    fetch.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });

    await expect(
      service.createPost("CSC 4110", "Title", "Tip", "Text")
    ).rejects.toThrow("Could not save post");
  });
});
