export interface UrlType {
  CFBundleURLName?: string;
  CFBundleURLSchemes: string[];
}

/** Whether the entry looks exactly like the one `updateNaverUrlTypes` adds. */
const isGenerated = (item: UrlType): boolean =>
  Object.keys(item).length === 2 &&
  item.CFBundleURLName === 'naver' &&
  item.CFBundleURLSchemes?.length === 1;

/**
 * Registers the scheme and drops the one an earlier prebuild registered.
 *
 * Entries the app wrote itself stay, whether they come from its Expo config
 * (`ownUrlTypes`) or were added to Info.plist by hand.
 */
export const updateNaverUrlTypes = (
  urlTypes: unknown,
  urlScheme: string,
  ownUrlTypes: unknown
): UrlType[] => {
  const own: UrlType[] = Array.isArray(ownUrlTypes) ? ownUrlTypes : [];
  const isOwn = (item: UrlType) =>
    own.some(
      (ownItem) =>
        ownItem.CFBundleURLName === item.CFBundleURLName &&
        ownItem.CFBundleURLSchemes?.includes(item.CFBundleURLSchemes[0]!)
    );

  const result = (
    Array.isArray(urlTypes) ? (urlTypes as UrlType[]) : []
  ).filter(
    (item) =>
      !isGenerated(item) ||
      item.CFBundleURLSchemes[0] === urlScheme ||
      isOwn(item)
  );

  const isRegistered = result.some(
    (item) =>
      item.CFBundleURLName === 'naver' &&
      item.CFBundleURLSchemes?.includes(urlScheme)
  );

  return isRegistered
    ? result
    : [
        ...result,
        { CFBundleURLName: 'naver', CFBundleURLSchemes: [urlScheme] },
      ];
};
