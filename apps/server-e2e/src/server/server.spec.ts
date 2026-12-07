import axios from 'axios';

describe('Server', () => {
  it('answers unknown endpoints with an error key', async () => {
    const { status, data } = await axios.get('/api/nope', {
      validateStatus: () => true,
    });

    expect(status).toBe(404);
    expect(data.errorKeys).toEqual(['errors.common.endpoint_not_found']);
  });

  it('creates, resumes and deletes a guest', async () => {
    const joined = await axios.post('/api/identity/guest');
    const [cookie] = joined.headers['set-cookie']?.[0].split(';') ?? [];
    const headers = { cookie };

    expect(joined.data.actor.kind).toBe('guest');

    const resumed = await axios.get('/api/identity', { headers });

    expect(resumed.data).toEqual(joined.data);

    await axios.delete('/api/identity', { headers });
    const left = await axios.get('/api/identity', { headers });

    expect(left.data).toEqual({ actor: null });
  });
});
