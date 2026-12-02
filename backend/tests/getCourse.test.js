// Unit tests for CourseService.getCourse()
// fetch is replaced with a fake (jest.fn) so no real server is called.
const { CourseService } = require("../../frontend/js/courseForumFacade");

describe("CourseService.getCourse()", () => {
  let service;

  beforeEach(() => {
    service = new CourseService();
    global.fetch = jest.fn(); // fake fetch for every test
  });

  afterEach(() => {
    delete global.fetch; // clean up so tests don't affect each other
  });

  test("returns the course when the server finds it", async () => {
    const course = { course_code: "CSC 4110", course_name: "Software Engineering" };
    fetch.mockResolvedValue({ ok: true, json: async () => course });

    const result = await service.getCourse("CSC 4110");

    expect(result).toEqual(course);
  });

  test("calls the right link, with the space encoded", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({}) });

    await service.getCourse("CSC 4110");

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      "https://wayne-state-course-forum.onrender.com/api/courses/CSC%204110"
    );
  });

  test("returns null when the course is not in the database", async () => {
    fetch.mockResolvedValue({ ok: false, status: 404 });

    const result = await service.getCourse("CSC 9999");

    expect(result).toBeNull();
  });

  test("returns null and skips the server for a bad course code", async () => {
    const result = await service.getCourse("hello");

    expect(result).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  test("passes the error on if the network is down", async () => {
    fetch.mockRejectedValue(new Error("Network down"));

    await expect(service.getCourse("CSC 4110")).rejects.toThrow("Network down");
  });
});
