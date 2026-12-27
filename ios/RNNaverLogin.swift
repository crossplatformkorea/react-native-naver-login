import Foundation
import NidThirdPartyLogin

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
	
	private var loginPromiseResolver: RCTPromiseResolveBlock? = nil
	/// The login whose answer the resolver gets.
	private var currentLoginId = 0
	private var lastLoginId = 0
	/// The logins the SDK has not answered. It never answers one that the user
	/// left in the Naver app, so these are not all still on the screen.
	private var openLoginIds: Set<Int> = []
	
	/// The calls that wait for the one delete request in flight.
	private var pendingDeletes: [(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock)] = []
	
	private static let notInitializedMessage = "initialize() 를 먼저 호출해야 합니다"
	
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
		
		return NidOAuth.shared.handleURL(url)
	}
	
	@objc
	func initialize(_ serviceUrlScheme: String, consumerKey: String, consumerSecret: String,
	                appName: String, disableNaverAppAuth: Bool) {
		DispatchQueue.main.async {
			// The SDK keeps the values of its first `initialize` until the app
			// restarts, so do not spend that on values that cannot work.
			guard ![serviceUrlScheme, consumerKey, consumerSecret].contains(where: { $0.isEmpty }) else { return }
			
			NidOAuth.shared.setLoginBehavior(disableNaverAppAuth ? .inAppBrowser : .appPreferredWithInAppBrowserFallback)
			NidOAuth.shared.initialize(
				appName: appName,
				clientId: consumerKey,
				clientSecret: consumerSecret,
				urlScheme: serviceUrlScheme
			)
			RNNaverLogin.isInitialized = true
		}
	}
	
	@objc
	func login(_ resolve: @escaping RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
		DispatchQueue.main.async { [self] in
			// Only one login can be in flight. Settle the one this call replaces,
			// or its promise stays pending forever.
			settleLogin(createLoginFailureResponse(isCancel: true, message: "새로운 로그인 요청으로 취소되었습니다"))
			
			guard RNNaverLogin.isInitialized else {
				resolve(createLoginFailureResponse(isCancel: false, message: RNNaverLogin.notInitializedMessage))
				return
			}
			
			loginPromiseResolver = resolve
			
			let previousId = currentLoginId
			lastLoginId += 1
			let id = lastLoginId
			currentLoginId = id
			openLoginIds.insert(id)
			
			NidOAuth.shared.requestLogin { [weak self] result in
				guard let self else { return }
				self.openLoginIds.remove(id)
				guard id == self.currentLoginId else { return }
				
				// The sign-in window of the previous login is in the way, as after a
				// double tap. The user goes on in that one, so wait for its answer.
				if case .failure(.clientError(.presentationAnchorNotFound)) = result,
				   self.openLoginIds.contains(previousId) {
					self.currentLoginId = previousId
					return
				}
				self.settleLogin(self.createLoginResponse(result))
			}
		}
	}
	
	@objc
	func logout(_ resolve: @escaping RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
		DispatchQueue.main.async {
			if RNNaverLogin.isInitialized {
				NidOAuth.shared.logout()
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
	
	/// Takes the waiting call out before settling it, so it does not settle twice.
	private func settleLogin(_ response: [String: Any]) {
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
			let message = isNetworkError(error)
				? "네이버 서버에서 응답을 받지 못했습니다. 기기의 토큰은 삭제되었지만 연동 해제는 확인되지 않았습니다"
				: error.localizedDescription
			deletes.forEach { $0.reject(message, message, nil) }
		}
	}
	
	private func createLoginResponse(_ result: Result<LoginResult, NidError>) -> [String: Any] {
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
		case .failure where RNNaverLogin.isHandlingCancel:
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
	private func isNetworkError(_ error: NidError) -> Bool {
		if case .serverError(.networkError) = error { return true }
		return false
	}
	
	private func createLoginFailureResponse(isCancel: Bool, message: String) -> [String: Any] {
		return [
			"isSuccess": false,
			"failureResponse": [
				"isCancel": isCancel,
				"message": message,
			],
		]
	}
}
