import Foundation
import NidThirdPartyLogin
import Security
import UIKit

// CocoaPods exposes React's types through the bridging header instead.
#if SWIFT_PACKAGE
import React
#endif

// `@usableFromInline` keeps the class symbol in optimized builds. Under SwiftPM
// the Objective-C code that needs it is in another target. Do not use `public`:
// apps would then see this class next to the one RNNaverLogin.h declares.
//
// All state is used on the main queue only.
@usableFromInline
@objc(RNNaverLogin)
class RNNaverLogin: NSObject {
	/// `NidOAuth.shared` crashes the app when it is used before its
	/// `initialize`. It outlives this module when JavaScript reloads.
	private static var isInitialized = false
	
	/// Whether the URL being handled says that the user cancelled.
	private static var isHandlingCancel = false
	
	/// The call that waits for a login. Static, like the login in the SDK, so the
	/// answer also arrives after JavaScript reloads.
	private static var loginPromiseResolver: RCTPromiseResolveBlock?
	
	/// Until when a new call waits for the open login instead of starting another.
	/// The SDK may never answer, for example when its window is gone.
	private static var joinDeadline: Date?
	/// Long enough for a double tap.
	private static let windowJoinTime: TimeInterval = 2
	/// The timeout of a request to the token server, which always ends.
	private static let requestJoinTime: TimeInterval = 60
	
	/// The calls that wait for the one delete request in flight.
	private var pendingDeletes: [(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock)] = []
	
	private static let notInitializedMessage = "initialize() 를 먼저 호출해야 합니다"
	
	override init() {
		super.init()
		NotificationCenter.default.addObserver(
			self,
			selector: #selector(didEnterBackground),
			name: UIApplication.didEnterBackgroundNotification,
			object: nil
		)
	}
	
	/// The user may come back from the Naver app without an answer, and the SDK
	/// does not tell.
	@objc
	private func didEnterBackground() {
		RNNaverLogin.joinDeadline = nil
	}
	
	private static var canJoinLogin: Bool {
		guard let joinDeadline else { return false }
		// While a system prompt of the login covers the app, it is not active.
		return Date() < joinDeadline || UIApplication.shared.applicationState != .active
	}
	
	@objc
	static func requiresMainQueueSetup() -> Bool {
		return false
	}
	
	@objc(handleOpenUrl:)
	static func handleOpenUrl(_ url: URL) -> Bool {
		// The SDK reports a cancel in the Naver app as an unknown error. It only
		// tells them apart, by these two values, since 6.0.0.
		let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
		isHandlingCancel = query.contains {
			($0.name == "code" && $0.value == "2") || ($0.name == "error_detail" && $0.value == "access_denied")
		}
		defer { isHandlingCancel = false }
		
		let isHandled = NidOAuth.shared.handleURL(url)
		if isHandled && query.contains(where: { $0.name == "authCode" }) {
			// The SDK now requests the token.
			joinDeadline = Date() + requestJoinTime
		}
		return isHandled
	}
	
	@objc
	func initialize(_ serviceUrlScheme: String, consumerKey: String, consumerSecret: String,
	                appName: String, disableNaverAppAuth: Bool) {
		DispatchQueue.main.async {
			// The SDK keeps the values of its first `initialize` until the app
			// restarts, so do not spend that on values that cannot work.
			guard ![serviceUrlScheme, consumerKey, consumerSecret].contains(where: { $0.isEmpty }) else { return }
			
			// iOS ends the app when the browser login gets `scheme://`.
			let urlScheme = serviceUrlScheme.components(separatedBy: ":")[0]
			
			NidOAuth.shared.setLoginBehavior(disableNaverAppAuth ? .inAppBrowser : .appPreferredWithInAppBrowserFallback)
			NidOAuth.shared.initialize(
				appName: appName,
				clientId: consumerKey,
				clientSecret: consumerSecret,
				urlScheme: urlScheme
			)
			RNNaverLogin.isInitialized = true
		}
	}
	
	@objc
	func login(_ resolve: @escaping RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
		DispatchQueue.main.async {
			// Only one call can wait for a login. Settle the one this call replaces,
			// or its promise stays pending forever.
			RNNaverLogin.settleLogin(RNNaverLogin.createLoginFailureResponse(isCancel: true, message: "새로운 로그인 요청으로 취소되었습니다"))
			
			guard RNNaverLogin.isInitialized else {
				resolve(RNNaverLogin.createLoginFailureResponse(isCancel: false, message: RNNaverLogin.notInitializedMessage))
				return
			}
			
			RNNaverLogin.loginPromiseResolver = resolve
			
			// After a double tap the sign-in window of the first call is still there.
			// Take over its answer. The SDK keeps the state of one login only, so a
			// second request would make it reject the first one.
			guard !RNNaverLogin.canJoinLogin else { return }
			
			// With a refresh token the SDK asks the server first.
			let hasRefreshToken = NidOAuth.shared.refreshToken != nil
			RNNaverLogin.joinDeadline = Date() + (hasRefreshToken ? RNNaverLogin.requestJoinTime : RNNaverLogin.windowJoinTime)
			
			NidOAuth.shared.requestLogin { result in
				RNNaverLogin.joinDeadline = nil
				RNNaverLogin.settleLogin(RNNaverLogin.createLoginResponse(result))
			}
		}
	}
	
	@objc
	func logout(_ resolve: @escaping RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
		DispatchQueue.main.async {
			if RNNaverLogin.isInitialized {
				NidOAuth.shared.logout()
			} else {
				// The SDK cannot do it yet. Without this the next login would sign the
				// same user in again without asking.
				RNNaverLogin.removeStoredTokens()
			}
			resolve(42)
		}
	}
	
	@objc
	func deleteToken(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
		DispatchQueue.main.async { [self] in
			guard RNNaverLogin.isInitialized else {
				reject(RNNaverLogin.notInitializedMessage, RNNaverLogin.notInitializedMessage, nil)
				return
			}
			
			// The SDK reports success when there is nothing to delete.
			guard let token = NidOAuth.shared.accessToken?.tokenString else {
				let message = "삭제할 토큰이 없습니다. 먼저 로그인해야 합니다"
				reject(message, message, nil)
				return
			}
			
			// A second call asks for the same thing, so it gets the answer of the first.
			pendingDeletes.append((resolve, reject))
			guard pendingDeletes.count == 1 else { return }
			
			NidOAuth.shared.disconnect { [weak self] result in
				// The SDK keeps the token when this fails. Remove it, as Android does,
				// but keep the token of a newer login.
				if case .failure = result, NidOAuth.shared.accessToken?.tokenString == token {
					NidOAuth.shared.logout()
				}
				self?.settleDeletes(result)
			}
		}
	}
	
	private static func removeStoredTokens() {
		SecItemDelete([
			kSecClass: kSecClassGenericPassword,
			kSecAttrService: Constant.keychainServiceName,
		] as CFDictionary)
	}
	
	/// Takes the waiting call out before settling it, so it does not settle twice.
	private static func settleLogin(_ response: [String: Any]) {
		let resolver = loginPromiseResolver
		loginPromiseResolver = nil
		resolver?(response)
	}
	
	private func settleDeletes(_ result: Result<Void, NidError>) {
		let deletes = pendingDeletes
		pendingDeletes = []
		
		switch result {
		case .success:
			deletes.forEach { $0.resolve(42) }
		case .failure(let error):
			// Not with `error` itself, for the reason `isNetworkError` gives.
			let message = RNNaverLogin.isNetworkError(error)
				? "네이버 서버에서 응답을 받지 못했습니다. 기기의 토큰은 삭제되었지만 연동 해제는 확인되지 않았습니다"
				: error.localizedDescription
			deletes.forEach { $0.reject(message, message, nil) }
		}
	}
	
	private static func createLoginResponse(_ result: Result<LoginResult, NidError>) -> [String: Any] {
		switch result {
		case .success(let login):
			return [
				"isSuccess": true,
				"successResponse": [
					"accessToken": login.accessToken.tokenString,
					"refreshToken": login.refreshToken.tokenString,
					"expiresAtUnixSecondString": "\(Int(login.accessToken.expiresAt.timeIntervalSince1970))",
					// The SDK does not pass this on. It is the only type Naver issues.
					"tokenType": "bearer",
				],
			]
		case .failure(.clientError(.canceledByUser)):
			return createLoginFailureResponse(isCancel: true, message: "CANCELBYUSER")
		case .failure where isHandlingCancel:
			return createLoginFailureResponse(isCancel: true, message: "CANCELBYUSER")
		case .failure(let error):
			return createLoginFailureResponse(
				isCancel: false,
				message: isNetworkError(error) ? "NETWORKERROR" : error.localizedDescription
			)
		}
	}
	
	/// The SDK describes these with everything it has, which can include the
	/// answer of the token server. Apps show and log the message, so leave it out.
	private static func isNetworkError(_ error: NidError) -> Bool {
		if case .serverError(.networkError) = error { return true }
		return false
	}
	
	private static func createLoginFailureResponse(isCancel: Bool, message: String) -> [String: Any] {
		return [
			"isSuccess": false,
			"failureResponse": [
				"isCancel": isCancel,
				"message": message,
			],
		]
	}
}
