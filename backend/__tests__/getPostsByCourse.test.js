const { getPostsByCourse } = require('../routes/posts');
const db = require('../db');

jest.mock('../db', () => ({ query: jest.fn() }));

describe('getPostsByCourse (GET /posts)', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { query: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('returns 400 when course query parameter is missing or invalid', async () => {
    req.query.course = 'invalid123!';
    await getPostsByCourse(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'A valid course query parameter is required.'
    });
    expect(db.query).not.toHaveBeenCalled();
  });

  test('returns 200 and list of posts for a valid course code', async () => {
    req.query.course = 'CSC 4110';
    const mockPosts = [
      { post_id: 1, title: 'Exam 3 Notes', content: 'Review lectures 9-15', tag: 'Study Guide' }
    ];
    db.query.mockResolvedValueOnce({ rows: mockPosts });

    await getPostsByCourse(req, res);

    expect(db.query).toHaveBeenCalledWith(expect.any(String), ['CSC', '4110']);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(mockPosts);
  });

  test('returns 500 when database query fails', async () => {
    req.query.course = 'CSC 4110';
    jest.spyOn(console, 'error').mockImplementation(() => {});
    db.query.mockRejectedValueOnce(new Error('DB connection error'));

    await getPostsByCourse(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error.' });
  });
});