import { updateNaverUrlTypes } from '../src/urlTypes';

const generated = (scheme: string) => ({
  CFBundleURLName: 'naver',
  CFBundleURLSchemes: [scheme],
});

describe('updateNaverUrlTypes', () => {
  it('adds the scheme next to what is there', () => {
    const other = { CFBundleURLSchemes: ['myapp'] };

    expect(updateNaverUrlTypes(undefined, 'new', undefined)).toEqual([
      generated('new'),
    ]);
    expect(updateNaverUrlTypes([other], 'new', undefined)).toEqual([
      other,
      generated('new'),
    ]);
  });

  it('drops the scheme of an earlier prebuild', () => {
    expect(updateNaverUrlTypes([generated('old')], 'new', undefined)).toEqual([
      generated('new'),
    ]);
  });

  it('changes nothing the second time', () => {
    const once = updateNaverUrlTypes(undefined, 'new', undefined);

    expect(updateNaverUrlTypes(once, 'new', undefined)).toEqual(once);
  });

  it('keeps an entry from the Expo config of the app', () => {
    expect(
      updateNaverUrlTypes([generated('own')], 'new', [generated('own')])
    ).toEqual([generated('own'), generated('new')]);
  });

  it('keeps an entry the app wrote into Info.plist, like the README one', () => {
    const own = { CFBundleTypeRole: 'Editor', ...generated('own') };

    expect(updateNaverUrlTypes([own], 'new', undefined)).toEqual([
      own,
      generated('new'),
    ]);
    expect(updateNaverUrlTypes([own], 'own', undefined)).toEqual([own]);
  });
});
