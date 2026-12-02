// Unit tests for CourseForumFacade.addPost()
const { CourseForumFacade } = require("../../frontend/js/courseForumFacade");

describe("CourseForumFacade.addPost()", () => {
  let forum;

  beforeEach(() => {
    forum = new CourseForumFacade();
    forum.postService.createPost = jest.fn();
    forum.postService.getPosts = jest.fn();
  });

  test("saves the post, then returns the new list of posts", async () => {
    const updated = [{ id: 1, title: "Old post" }, { id: 2, title: "My new post" }];
    forum.postService.createPost.mockResolvedValue({ id: 2 });
    forum.postService.getPosts.mockResolvedValue(updated);

    const result = await forum.addPost("CSC 4110", "My new post", "Tip", "Text");

    expect(forum.postService.createPost).toHaveBeenCalledWith("CSC 4110", "My new post", "Tip", "Text");
    expect(result).toEqual(updated);
  });

  test("saves first, and only then reloads the posts", async () => {
    const order = [];
    forum.postService.createPost.mockImplementation(async () => { order.push("create"); });
    forum.postService.getPosts.mockImplementation(async () => { order.push("get"); return []; });

    await forum.addPost("CSC 4110", "Title", "Tip", "Text");

    expect(order).toEqual(["create", "get"]);
  });

  test("does not reload posts if saving fails", async () => {
    forum.postService.createPost.mockRejectedValue(new Error("You must be logged in to post"));

    await expect(
      forum.addPost("CSC 4110", "Title", "Tip", "Text")
    ).rejects.toThrow("You must be logged in to post");
    expect(forum.postService.getPosts).not.toHaveBeenCalled();
  });
});
