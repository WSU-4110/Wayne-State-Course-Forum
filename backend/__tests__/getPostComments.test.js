const { getPostComments } = require('../routes/posts');
const db = require('../db');

jest.mock('../db', () => ({ query: jest.fn() }));

describe('getPostComments (GET /posts/:id/comments)', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { params: { id: '7' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('returns 200 and ordered list of comments for a post', async () => {
    const mockComments = [
      { comment_id: 1, post_id: 7, content: 'First comment', author_email: 'student@wayne.edu' },
      { comment_id: 2, post_id: 7, content: 'Second comment', author_email: 'peer@wayne.edu' }
    ];
    db.query.mockResolvedValueOnce({ rows: mockComments });

    await getPostComments(req, res);

    expect(db.query).toHaveBeenCalledWith(expect.any(String), ['7']);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(mockComments);
  });

  test('returns 500 if database fails while loading comments', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    db.query.mockRejectedValueOnce(new Error('Query timeout'));

    await getPostComments(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Failed to load comments.' });
  });
});