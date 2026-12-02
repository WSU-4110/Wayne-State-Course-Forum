const { updatePost } = require('../routes/posts');
const db = require('../db');

jest.mock('../db', () => ({ query: jest.fn() }));

describe('updatePost (PATCH /posts/:id)', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = {
      params: { id: '5' },
      session: { userId: 10 },
      body: { title: 'Updated Title', content: 'Updated content', tag: 'Discussion' }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('returns 401 when user is unauthenticated', async () => {
    req.session.userId = undefined;
    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'You must be logged in to edit a post.'
    });
  });

  test('returns 400 when title, content, or tag is blank', async () => {
    req.body.content = '   ';
    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Title, content, and tag are required.'
    });
  });

  test('returns 404 when post does not exist or user is not owner', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Post not found or you do not have permission to edit it.'
    });
  });

  test('returns 200 and updated post when authorized and valid', async () => {
    const updatedRow = { post_id: 5, title: 'Updated Title', content: 'Updated content', tag: 'Discussion' };
    db.query.mockResolvedValueOnce({ rows: [updatedRow] });

    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(updatedRow);
  });
});