// Unit tests for PostService.getPosts()
const { PostService } = require("../../frontend/js/courseForumFacade");

describe("PostService.getPosts()", () => {
  let service;

  beforeEach(() => {
    service = new PostService();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    delete global.fetch;
  });

  test("returns the list of posts for a course", async () => {
    const posts = [
      { id: 1, title: "Start the project early", tag: "Tip" },
      { id: 2, title: "Weekly quizzes", tag: "Workload" }
    ];
    fetch.mockResolvedValue({ ok: true, json: async () => posts });

    const result = await service.getPosts("CSC 4110");

    expect(result).toEqual(posts);
    expect(result).toHaveLength(2);
  });

  test("returns an empty list when a course has no posts", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => [] });

    const result = await service.getPosts("MAT 2010");

    expect(result).toEqual([]);
  });

  test("calls the posts link with the course code in it", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => [] });

    await service.getPosts("CSC 4110");

    expect(fetch).toHaveBeenCalledWith(
      "https://wayne-state-course-forum.onrender.com/api/posts?course=CSC%204110"
    );
  });

  test("throws an error when the server says no", async () => {
    fetch.mockResolvedValue({ ok: false, status: 500 });

    await expect(service.getPosts("CSC 4110")).rejects.toThrow("Could not load posts");
  });
});
