package com.dooboolab.naverlogin

import android.util.Log
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.navercorp.nid.NaverIdLoginSDK
import com.navercorp.nid.oauth.NidOAuthErrorCode
import com.navercorp.nid.oauth.NidOAuthLogin
import com.navercorp.nid.oauth.NidOAuthLoginState
import com.navercorp.nid.oauth.OAuthLoginCallback

class RNNaverLoginModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(
    reactContext,
) {
    override fun getName() = "RNNaverLogin"

    @ReactMethod
    fun logout(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            callLogout()
            promise.safeResolve(null)
        }
    }

    private fun callLogout() =
        try {
            // `NaverIdLoginSDK::logout` only produced a callable reference and threw it
            // away, so logout never ran and the local token was never cleared.
            NaverIdLoginSDK.logout()
        } catch (e: Throwable) {
            Log.d(name, "callLogout failed: $e")
        }

    @ReactMethod
    fun initialize(
        consumerKey: String,
        consumerSecret: String,
        appName: String,
    ) {
        UiThreadUtil.runOnUiThread {
            NaverIdLoginSDK.initialize(
                reactApplicationContext,
                clientId = consumerKey,
                clientSecret = consumerSecret,
                clientName = appName,
            )
        }
    }

    @ReactMethod
    fun login(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            // Only one login can be in flight. Settle the one this call replaces,
            // or its promise stays pending forever.
            loginPromise?.safeResolve(createReplacedLoginResponse())
            loginPromise = promise
            val activity = reactApplicationContext.currentActivity
            if (activity == null) {
                onLoginFailure("현재 실행중인 Activity 를 찾을 수 없습니다")
                return@runOnUiThread
            }
            try {
                NaverIdLoginSDK.authenticate(
                    activity,
                    object : OAuthLoginCallback {
                        override fun onSuccess() {
                            onLoginSuccess()
                        }

                        override fun onFailure(
                            httpStatus: Int,
                            message: String,
                        ) {
                            onLoginFailure(message)
                        }

                        override fun onError(
                            errorCode: Int,
                            message: String,
                        ) {
                            onLoginFailure(message)
                        }
                    },
                )
                // Before `initialize()` the SDK shows a toast and never calls back.
                if (NaverIdLoginSDK.getState() == NidOAuthLoginState.NEED_INIT) {
                    onLoginFailure("initialize() 를 먼저 호출해야 합니다")
                }
            } catch (je: Exception) {
                onLoginFailure(je.localizedMessage)
            }
        }
    }

    @ReactMethod
    fun deleteToken(promise: Promise) {
        UiThreadUtil.runOnUiThread {
            // The SDK would throw inside its own coroutine, which crashes the app.
            if (!isInitialized()) {
                val message = "initialize() 를 먼저 호출해야 합니다"
                promise.safeReject(message, message)
                return@runOnUiThread
            }
            NidOAuthLogin().callDeleteTokenApi(
                object : OAuthLoginCallback {
                    override fun onSuccess() = promise.safeResolve(null)

                    override fun onFailure(
                        httpStatus: Int,
                        message: String,
                    ) = promise.safeReject(message, message)

                    override fun onError(
                        errorCode: Int,
                        message: String,
                    ) = promise.safeReject(message, message)
                },
            )
        }
    }

    /** `getState()` reads preferences that need the context `initialize()` sets. */
    private fun isInitialized() =
        NaverIdLoginSDK.isInitialized() && NaverIdLoginSDK.getState() != NidOAuthLoginState.NEED_INIT

    companion object {
        private var loginPromise: Promise? = null

        private fun onLoginSuccess() =
            loginPromise?.run {
                safeResolve(createLoginSuccessResponse())
                loginPromise = null
            }

        private fun onLoginFailure(message: String?) =
            loginPromise?.run {
                safeResolve(createLoginFailureResponse(message))
                loginPromise = null
            }

        private fun createLoginSuccessResponse() =
            Arguments.createMap().apply {
                putBoolean("isSuccess", true)
                putMap(
                    "successResponse",
                    Arguments.createMap().apply {
                        putString("accessToken", NaverIdLoginSDK.getAccessToken())
                        putString("refreshToken", NaverIdLoginSDK.getRefreshToken())
                        putString("expiresAtUnixSecondString", NaverIdLoginSDK.getExpiresAt().toString())
                        putString("tokenType", NaverIdLoginSDK.getTokenType())
                    },
                )
            }

        private fun createReplacedLoginResponse() =
            Arguments.createMap().apply {
                putBoolean("isSuccess", false)
                putMap(
                    "failureResponse",
                    Arguments.createMap().apply {
                        putString("message", "새로운 로그인 요청으로 취소되었습니다")
                        putBoolean("isCancel", true)
                    },
                )
            }

        private fun createLoginFailureResponse(additionalMessage: String?) =
            Arguments.createMap().apply {
                putBoolean("isSuccess", false)
                putMap(
                    "failureResponse",
                    Arguments.createMap().apply {
                        val (errorCode, errorDescription) =
                            try {
                                NaverIdLoginSDK.getLastErrorCode().code to NaverIdLoginSDK.getLastErrorDescription()
                            } catch (e: Exception) {
                                val errorMessage =
                                    "failed to call NaverIdLoginSDK.getLastErrorCode() or NaverIdLoginSDK.getLastErrordescription()"
                                errorMessage to errorMessage
                            }

                        val isCancel =
                            errorCode == NidOAuthErrorCode.CLIENT_USER_CANCEL.code ||
                                (errorCode == "access_denied" && errorDescription == "Canceled By User")

                        putString("message", additionalMessage ?: "알 수 없는 에러입니다")
                        putString("lastErrorCodeFromNaverSDK", errorCode)
                        putString("lastErrorDescriptionFromNaverSDK", errorDescription)
                        putBoolean("isCancel", isCancel)
                    },
                )
            }
    }
}
