const { updatePost } = require('../routes/posts');
const db = require('../db');

jest.mock('../db', () => ({
  connect: jest.fn(),
  query: jest.fn()
}));

describe('updatePost (PATCH /posts/:id)', () => {
  let mockClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient = {
      query: jest.fn(),
      release: jest.fn()
    };
    db.connect.mockResolvedValue(mockClient);
  });

  test('returns 401 when user is not logged in', async () => {
    const req = { params: { id: '1' }, body: { title: 'T', content: 'C', tag: 'General' }, session: {} };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('returns 400 for invalid post ID', async () => {
    const req = { params: { id: 'abc' }, body: { title: 'T', content: 'C', tag: 'General' }, session: { userId: 1 } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 400 when title, content, or tag is missing', async () => {
    const req = { params: { id: '1' }, body: { title: '', content: 'C', tag: 'General' }, session: { userId: 1 } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('returns 404 when post does not exist or user is not owner', async () => {
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // SELECT existing post
      .mockResolvedValueOnce({}); // ROLLBACK

    const req = { params: { id: '1' }, body: { title: 'T', content: 'C', tag: 'Assignment Heavy' }, session: { userId: 1 } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Post not found or you do not have permission to edit it.'
    });
  });

  test('returns 200 and updated post when authorized and valid', async () => {
    const updatedRow = { post_id: 1, title: 'New', content: 'Body', tag: 'Assignment Heavy' };

    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({
        rows: [{ post_id: 1, title: 'Old', content: 'Old body', content_version: 1 }]
      }) // SELECT existing post
      .mockResolvedValueOnce({ rows: [updatedRow] }) // UPDATE posts
      .mockResolvedValueOnce({}) // UPDATE reports (reset AI moderation)
      .mockResolvedValueOnce({}); // COMMIT

    const req = { params: { id: '1' }, body: { title: 'New', content: 'Body', tag: 'Assignment Heavy' }, session: { userId: 1 } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await updatePost(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(updatedRow);
  });
});