import axios from 'axios';

describe('Server', () => {
  it('answers unknown endpoints with an error key', async () => {
    const { status, data } = await axios.get('/api/nope', {
      validateStatus: () => true,
    });

    expect(status).toBe(404);
    expect(data.errorKeys).toEqual(['errors.common.endpoint_not_found']);
  });
});
