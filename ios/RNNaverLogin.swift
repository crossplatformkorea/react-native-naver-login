import Foundation
import NaverThirdPartyLogin

@objc(RNNaverLogin)
class RNNaverLogin: NSObject {
	private var connection: NaverThirdPartyLoginConnection {
		get {
			return NaverThirdPartyLoginConnection.getSharedInstance()
		}
	}
	
	private var loginPromiseResolver: RCTPromiseResolveBlock? = nil
	
	/// The calls that wait for the one delete request in flight. Main queue only,
	/// like `loginPromiseResolver`.
	private var pendingDeletes: [(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock)] = []
	/// Tells the timeout of an earlier delete request from the current one.
	private var deleteRequestId = 0
	
	/// The SDK ends every request after 3 seconds, and reports nothing when a
	/// delete request ends that way. Two more seconds let a real answer arrive.
	private static let deleteTimeout: TimeInterval = 5
	
	private static let notInitializedMessage = "initialize() 를 먼저 호출해야 합니다"
	
	@objc
	static func requiresMainQueueSetup() -> Bool{
		return false;
	}
  
  @objc
  func initialize(_ serviceUrlScheme: String, consumerKey: String, consumerSecret: String,
                  appName: String, disableNaverAppAuth: Bool) {
    DispatchQueue.main.async { [self] in
      connection.serviceUrlScheme = serviceUrlScheme
      connection.consumerKey = consumerKey
      connection.consumerSecret = consumerSecret
      connection.appName = appName
      connection.isNaverAppOauthEnable = disableNaverAppAuth ? false : true
      connection.isInAppOauthEnable = true
    }
  }
	
	@objc
	func login(_ resolve: @escaping RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock){
		DispatchQueue.main.async { [self] in
			// Only one login can be in flight. Settle the one this call replaces,
			// or its promise stays pending forever.
			loginPromiseResolver?(createLoginFailureResponse(isCancel: true, additionalMessage: "새로운 로그인 요청으로 취소되었습니다"))
			loginPromiseResolver = nil
			
			// The SDK reports this through the URL scheme, which is not set yet then.
			guard isInitialized, !isEmpty(connection.serviceUrlScheme) else {
				resolve(createLoginFailureResponse(isCancel: false, additionalMessage: RNNaverLogin.notInitializedMessage))
				return
			}
			
			loginPromiseResolver = resolve
			connection.delegate = self
			connection.requestThirdPartyLogin()
		}
	}
	
	@objc
	func logout(_ resolve: @escaping RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock) {
		DispatchQueue.main.async { [self] in
			connection.resetToken()
			resolve(42)
		}
	}
	
	@objc
	func deleteToken(_ resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) {
		DispatchQueue.main.async { [self] in
			guard isInitialized else {
				reject(RNNaverLogin.notInitializedMessage, RNNaverLogin.notInitializedMessage, nil)
				return
			}
			
			// The SDK runs one request at a time. A second call asks for the same
			// thing, so it gets the answer of the first.
			pendingDeletes.append((resolve, reject))
			guard pendingDeletes.count == 1 else { return }
			
			let token = connection.accessToken
			guard !isEmpty(token) else {
				rejectDeletes("삭제할 토큰이 없습니다. 먼저 로그인해야 합니다")
				return
			}
			
			deleteRequestId += 1
			let requestId = deleteRequestId
			DispatchQueue.main.asyncAfter(deadline: .now() + RNNaverLogin.deleteTimeout) { [weak self] in
				guard let self = self, requestId == self.deleteRequestId, !self.pendingDeletes.isEmpty else { return }
				
				// The SDK has normally cleared the token by now. Make sure of it, as
				// Android does on failure, but keep the token of a newer login.
				if self.connection.accessToken == token {
					self.connection.resetToken()
				}
				self.rejectDeletes("네이버 서버에서 응답을 받지 못했습니다. 기기의 토큰은 삭제되었지만 연동 해제는 확인되지 않았습니다")
			}
			
			// `login()` may not have run since the app started.
			connection.delegate = self
			connection.requestDeleteToken()
		}
	}
	
	private var isInitialized: Bool {
		return !isEmpty(connection.consumerKey) && !isEmpty(connection.consumerSecret)
	}
	
	private func isEmpty(_ value: String?) -> Bool {
		return value?.isEmpty ?? true
	}
	
	/// Takes the waiting calls out before settling them, so none settles twice.
	private func takePendingDeletes() -> [(resolve: RCTPromiseResolveBlock, reject: RCTPromiseRejectBlock)] {
		defer { pendingDeletes = [] }
		return pendingDeletes
	}
	
	private func rejectDeletes(_ message: String, _ error: Error? = nil) {
		takePendingDeletes().forEach { $0.reject(message, message, error) }
	}
	
	/// Never called, but it has to exist. When a token request fails on the
	/// network, the SDK reports it (as `NETWORKERROR`) only if its delegate
	/// responds to this selector. Otherwise `login()` would never settle.
	@objc(loginFailWithErrorCode:)
	func loginFail(withErrorCode errorCode: Int32) {}
}

extension RNNaverLogin: NaverThirdPartyLoginConnectionDelegate {
	private func createLoginSuccessResponse() -> [String: Any] {
		return [
			"isSuccess": true,
			"successResponse": [
				"accessToken": connection.accessToken ?? "",
				"refreshToken": connection.refreshToken ?? "",
				"expiresAtUnixSecondString": "\(Int(connection.accessTokenExpireDate?.timeIntervalSince1970 ?? 0))",
				"tokenType": connection.tokenType ?? "",
			],
		];
	}
	
	private func createLoginFailureResponse(isCancel: Bool, additionalMessage: String?) -> [String: Any] {
		return [
			"isSuccess": false,
			"failureResponse": [
				"isCancel": isCancel,
				"message": additionalMessage ?? "알 수 없는 에러입니다",
			],
		];
	}
	
	// Login Success
	func oauth20ConnectionDidFinishRequestACTokenWithAuthCode() {
		guard let resolver = loginPromiseResolver else { return }
		debugE("oauth20ConnectionDidFinishRequestACTokenWithAuthCode")
		
		resolver(createLoginSuccessResponse())
		loginPromiseResolver = nil
	}
	// Login Success
	func oauth20ConnectionDidFinishRequestACTokenWithRefreshToken() {
		guard let resolver = loginPromiseResolver else { return }
		debugE("oauth20ConnectionDidFinishRequestACTokenWithRefreshToken")
		
		resolver(createLoginSuccessResponse())
		loginPromiseResolver = nil
	}
	
	/* THIRDPARTYLOGIN_RECEIVE_TYPE
	 SUCCESS = 0,
	 PARAMETERNOTSET = 1,
	 CANCELBYUSER = 2,
	 NAVERAPPNOTINSTALLED = 3 ,
	 NAVERAPPVERSIONINVALID = 4,
	 OAUTHMETHODNOTSET = 5,
	 INVALIDREQUEST = 6,
	 CLIENTNETWORKPROBLEM = 7,
	 UNAUTHORIZEDCLIENT = 8,
	 UNSUPPORTEDRESPONSETYPE = 9,
	 NETWORKERROR = 10,
	 UNKNOWNERROR = 11
	 */
	
	private var receiveTypeToMessage: [String] {
		get {
			return [
				"SUCCESS",
				"PARAMETERNOTSET",
				"CANCELBYUSER",
				"NAVERAPPNOTINSTALLED",
				"NAVERAPPVERSIONINVALID",
				"OAUTHMETHODNOTSET",
				"INVALIDREQUEST",
				"CLIENTNETWORKPROBLEM",
				"UNAUTHORIZEDCLIENT",
				"UNSUPPORTEDRESPONSETYPE",
				"NETWORKERROR",
				"UNKNOWNERROR",
			]
		}
	}
	
	func oauth20Connection(_ oauthConnection: NaverThirdPartyLoginConnection!, didFailAuthorizationWithReceive receiveType: THIRDPARTYLOGIN_RECEIVE_TYPE) {
		debugE("oauth20Connection didFailAuthorizationWithReceive")
		
		let errorCode = Int(receiveType.rawValue)
		let isCancel = errorCode == 2
		
		let message = receiveTypeToMessage.indices.contains(errorCode) ? receiveTypeToMessage[errorCode] : "UNKNOWNERROR"
		
		// The two codes a delete request can fail with: PARAMETERNOTSET and
		// CLIENTNETWORKPROBLEM. The rest come from a login.
		if !pendingDeletes.isEmpty && (errorCode == 1 || errorCode == 7) {
			rejectDeletes(message)
			return
		}
		
		guard let resolver = loginPromiseResolver else { return }
		
		resolver(createLoginFailureResponse(isCancel: isCancel, additionalMessage: message))
		loginPromiseResolver = nil
	}
	
	
	// General Error handling
	func oauth20Connection(_ oauthConnection: NaverThirdPartyLoginConnection!, didFailWithError error: Error!) {
		debugE("oauth20Connection didFailWithError \(error.localizedDescription)")
		
		// Requests run one at a time, so this is the answer to the delete request
		// even when a login screen is open.
		if !pendingDeletes.isEmpty {
			rejectDeletes(error.localizedDescription, error)
			return
		}
		
		guard let resolver = loginPromiseResolver else { return }
		
		// TODO I can't sure this is correct
		let isCancel = error.localizedDescription.contains("access_denied")
		
		resolver(createLoginFailureResponse(isCancel: isCancel, additionalMessage: error.localizedDescription))
		loginPromiseResolver = nil
	}
	
	// Delete token success
	func oauth20ConnectionDidFinishDeleteToken() {
		debugE("oauth20ConnectionDidFinishDeleteToken")
		
		takePendingDeletes().forEach { $0.resolve(42) }
	}
}

fileprivate func debugE(_ msg: Any...){
#if DEBUG
	if msg.count == 0{
		print("🧩",msg,"🧩")
	}else{
		var msgs = ""
		for i in msg{
			msgs += "\(i) "
		}
		print("🧩",msgs,"🧩")
	}
#endif
}

