import { UrlSegment } from '@angular/router';

import { matchChannel } from './chat.routes';

const toSegments = (...paths: string[]) =>
  paths.map((path) => new UrlSegment(path, {}));

describe('matchChannel', () => {
  it('matches with and without a channel', () => {
    const [segment] = toSegments('channel-1');

    expect(matchChannel([])).toEqual({ consumed: [], posParams: {} });
    expect(matchChannel([segment])).toEqual({
      consumed: [segment],
      posParams: { channelId: segment },
    });
  });

  it('refuses longer addresses', () => {
    expect(matchChannel(toSegments('channel-1', 'more'))).toBeNull();
  });
});
