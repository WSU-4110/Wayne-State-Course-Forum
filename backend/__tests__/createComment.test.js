const { createComment } = require('../routes/posts');
const db = require('../db');

jest.mock('../db', () => ({ query: jest.fn() }));

describe('createComment (POST /posts/:id/comments)', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = {
      params: { id: '7' },
      session: { userId: 10 },
      body: { content: 'Great explanation!' }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('returns 401 when user is not logged in', async () => {
    req.session.userId = null;
    await createComment(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'You must be logged in to comment.'
    });
  });

  test('returns 400 when comment content is empty or whitespace', async () => {
    req.body.content = '   ';
    await createComment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Comment cannot be empty.'
    });
  });

  test('returns 404 when foreign key constraint indicates post does not exist', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const fkError = new Error('Foreign key violation');
    fkError.code = '23503';
    db.query.mockRejectedValueOnce(fkError);

    await createComment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Post not found.' });
  });

  test('returns 201 and created comment with author_email on success', async () => {
    const newComment = { comment_id: 21, post_id: '7', user_id: 10, content: 'Great explanation!' };
    db.query
      .mockResolvedValueOnce({ rows: [newComment] })
      .mockResolvedValueOnce({ rows: [{ email: 'ramiz@wayne.edu' }] });

    await createComment(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      ...newComment,
      author_email: 'ramiz@wayne.edu'
    });
  });
});