const { deletePost } = require('../routes/posts');
const db = require('../db');

jest.mock('../db', () => ({ query: jest.fn() }));

describe('deletePost (DELETE /posts/:id)', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = {
      params: { id: '12' },
      session: { userId: 10 }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('returns 401 when user is not logged in', async () => {
    req.session.userId = null;
    await deletePost(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'You must be logged in to delete a post.'
    });
  });

  test('returns 404 when post is missing or belongs to another user', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    await deletePost(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Post not found or you do not have permission to delete it.'
    });
  });

  test('returns 200 and confirmation message when deletion succeeds', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ post_id: '12' }] });
    await deletePost(req, res);

    expect(db.query).toHaveBeenCalledWith(expect.any(String), ['12', 10]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: 'Post deleted successfully',
      post_id: '12'
    });
  });
});