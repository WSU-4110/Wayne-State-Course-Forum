// Unit tests for CourseForumFacade.loadCoursePage()
// Here we fake the two services, not fetch, so we only test the facade itself.
const { CourseForumFacade } = require("../../frontend/js/courseForumFacade");

describe("CourseForumFacade.loadCoursePage()", () => {
  let forum;

  beforeEach(() => {
    forum = new CourseForumFacade();
    forum.courseService.getCourse = jest.fn();
    forum.postService.getPosts = jest.fn();
  });

  test("returns the course and its posts together", async () => {
    const course = { course_name: "Software Engineering" };
    const posts = [{ id: 1, title: "Start early" }];
    forum.courseService.getCourse.mockResolvedValue(course);
    forum.postService.getPosts.mockResolvedValue(posts);

    const result = await forum.loadCoursePage("CSC 4110");

    expect(result).toEqual({ course, posts });
  });

  test("asks both services about the same course", async () => {
    forum.courseService.getCourse.mockResolvedValue({});
    forum.postService.getPosts.mockResolvedValue([]);

    await forum.loadCoursePage("CSC 4110");

    expect(forum.courseService.getCourse).toHaveBeenCalledWith("CSC 4110");
    expect(forum.postService.getPosts).toHaveBeenCalledWith("CSC 4110");
  });

  test("gives course = null when the course is not found", async () => {
    forum.courseService.getCourse.mockResolvedValue(null);
    forum.postService.getPosts.mockResolvedValue([]);

    const result = await forum.loadCoursePage("CSC 9999");

    expect(result.course).toBeNull();
    expect(result.posts).toEqual([]);
  });

  test("passes the error on when posts fail to load", async () => {
    forum.courseService.getCourse.mockResolvedValue({});
    forum.postService.getPosts.mockRejectedValue(new Error("Could not load posts"));

    await expect(forum.loadCoursePage("CSC 4110")).rejects.toThrow("Could not load posts");
  });
});
