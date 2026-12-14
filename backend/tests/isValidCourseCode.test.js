// Unit tests for CourseService.isValidCourseCode()
// It has no fetch call, so nothing needs to be faked here.
const { CourseService } = require("../../frontend/js/courseForumFacade");

describe("CourseService.isValidCourseCode()", () => {
  let service;

  beforeEach(() => {
    service = new CourseService(); // fresh object for every test
  });

  test("accepts a normal course code", () => {
    expect(service.isValidCourseCode("CSC 4110")).toBe(true);
  });

  test("accepts lowercase letters and extra spaces at the ends", () => {
    expect(service.isValidCourseCode("  mat 2010 ")).toBe(true);
  });

  test("rejects a code with no space", () => {
    expect(service.isValidCourseCode("CSC4110")).toBe(false);
  });

  test("rejects a code with the wrong number of digits", () => {
    expect(service.isValidCourseCode("CSC 411")).toBe(false);
    expect(service.isValidCourseCode("CSC 41100")).toBe(false);
  });

  test("rejects an empty string", () => {
    expect(service.isValidCourseCode("")).toBe(false);
  });

  test("rejects things that are not text", () => {
    expect(service.isValidCourseCode(null)).toBe(false);
    expect(service.isValidCourseCode(undefined)).toBe(false);
    expect(service.isValidCourseCode(4110)).toBe(false);
  });
});

// Boundary values: a subject has 2 to 4 letters.
// One row per input: the value just outside and just inside each edge.
describe("CourseService.isValidCourseCode() letter-count edges", () => {
  const service = new CourseService();

  test.each([
    ["C 4110", false],     // 1 letter: just below the lower edge
    ["CS 4110", true],     // 2 letters: on the lower edge
    ["CSCE 4110", true],   // 4 letters: on the upper edge
    ["CSCEE 4110", false], // 5 letters: just above the upper edge
  ])("%s -> %s", (code, expected) => {
    expect(service.isValidCourseCode(code)).toBe(expected);
  });
});
