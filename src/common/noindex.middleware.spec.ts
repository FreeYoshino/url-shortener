import { noindexMiddleware } from './noindex.middleware';

describe('noindexMiddleware', () => {
  it('should set X-Robots-Tag to noindex and call next', () => {
    const setHeader = jest.fn();
    const next = jest.fn();

    noindexMiddleware({} as never, { setHeader } as never, next);

    expect(setHeader).toHaveBeenCalledWith('X-Robots-Tag', 'noindex');
    expect(next).toHaveBeenCalledTimes(1);
  });
});
