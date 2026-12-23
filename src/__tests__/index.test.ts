import NaverLogin from '../index';

jest.mock('react-native', () => ({
  NativeModules: { RNNaverLogin: {} },
  Platform: { OS: 'ios' },
}));

const mockFetch = (response: Partial<Response>) => {
  globalThis.fetch = jest.fn().mockResolvedValue(response);
};

describe('getProfile', () => {
  it('resolves with the response body', async () => {
    const body = { resultcode: '00', message: 'success' };
    mockFetch({ ok: true, json: async () => body });

    await expect(NaverLogin.getProfile('token')).resolves.toBe(body);
  });

  it('rejects with what Naver answered, along with the HTTP status', async () => {
    mockFetch({
      ok: false,
      status: 401,
      url: 'https://openapi.naver.com/v1/nid/me',
      json: async () => ({
        resultcode: '024',
        message: 'Authentication failed',
      }),
    });

    await expect(NaverLogin.getProfile('expired')).rejects.toMatchObject({
      status: 401,
      path: 'https://openapi.naver.com/v1/nid/me',
      resultcode: '024',
      message: 'Authentication failed',
    });
  });

  it('still rejects with the HTTP status when the body is not JSON', async () => {
    mockFetch({
      ok: false,
      status: 502,
      url: 'https://openapi.naver.com/v1/nid/me',
      json: async () => {
        throw new SyntaxError('Unexpected token <');
      },
    });

    await expect(NaverLogin.getProfile('token')).rejects.toMatchObject({
      status: 502,
      error: '네이버 API 호출 실패 (502)',
    });
  });
});
