#import <Foundation/Foundation.h>

/// What an app needs from this library in its AppDelegate or SceneDelegate.
/// The implementation is in RNNaverLogin.swift.
@interface RNNaverLogin : NSObject

/// Finishes a login when the Naver app returns to this one.
///
/// Returns NO for a URL that does not come from a login in the Naver app.
/// Swift: `RNNaverLogin.handleOpen(url)`
+ (BOOL)handleOpenUrl:(nonnull NSURL *)url;

@end
