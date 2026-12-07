import { createNickname } from './nickname';

describe('createNickname', () => {
  it('joins an adjective, an animal and four digits', () => {
    expect(createNickname()).toMatch(/^[a-z]+-[a-z]+-[1-9]\d{3}$/);
  });
});
