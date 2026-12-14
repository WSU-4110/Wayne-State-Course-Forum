const { createPost } = require('../routes/posts');
const db = require('../db');

jest.mock('../db', () => ({ query: jest.fn() }));

describe('createPost (POST /posts)', () => {
  let req, res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = {
      session: { userId: 10 },
      body: {
        title: 'Project Help',
        content: 'How do I configure Jest?',
        tag: 'Assignment Heavy',
        courseCode: 'CSC 4110'
      }
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  });

  test('returns 401 if user is not logged in', async () => {
    req.session.userId = null;
    await createPost(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      error: 'You must be logged in to create a post.'
    });
  });

  test('returns 400 if required fields are missing', async () => {
    req.body.title = '';
    await createPost(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Title, content, and tag are required.'
    });
  });

  test('returns 404 if course does not exist in database', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    await createPost(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'Course not found.' });
  });

  test('returns 201 and newly created post on valid input', async () => {
    const createdPost = { post_id: 5, title: 'Project Help', course_id: 2, user_id: 10 };
    db.query
      .mockResolvedValueOnce({ rows: [{ course_id: 2 }] })
      .mockResolvedValueOnce({ rows: [createdPost] });

    await createPost(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(createdPost);
  });
});