// swift-tools-version: 6.0

import PackageDescription

// React Native's Swift Package Manager setup (`npx react-native spm add`) builds
// the library from this file. CocoaPods builds the same sources from
// RNNaverLogin.podspec.
//
// A SwiftPM target cannot mix Swift and Objective-C, so there are two: the Swift
// implementation, and `RNNaverLogin` with the header apps import and the macros
// that register the module. `RNNaverLogin` is also the module name CocoaPods
// gives the pod, so `import RNNaverLogin` works in both.

// Paths are relative to the link React Native creates for this package in the
// app's ios/build/generated/autolinking/libs.
let reactNative = Package.Dependency.package(name: "ReactNative", path: "../../../../xcframeworks")

let reactHeaders: [Target.Dependency] = [
    .product(name: "ReactHeaders", package: "ReactNative"),
    .product(name: "ReactNativeHeaders", package: "ReactNative"),
    .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
]

let package = Package(
    name: "RNNaverLogin",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "RNNaverLogin", targets: ["RNNaverLogin", "RNNaverLoginSwift"]),
    ],
    dependencies: [
        reactNative,
        // 6.0.0 no longer gives out the refresh token, which `login()` returns.
        // The lower bound is the version in the podspec.
        .package(url: "https://github.com/naver/naveridlogin-sdk-ios-swift", "5.2.1"..<"6.0.0"),
    ],
    targets: [
        .target(
            name: "RNNaverLoginSwift",
            dependencies: [
                .product(name: "ReactHeaders", package: "ReactNative"),
                .product(name: "NidThirdPartyLogin", package: "naveridlogin-sdk-ios-swift"),
            ],
            path: "ios",
            exclude: ["RNNaverLogin.m", "RNNaverLogin-Bridging-Header.h", "RNNaverLogin.xcodeproj", "include"],
            sources: ["RNNaverLogin.swift"]
        ),
        .target(
            name: "RNNaverLogin",
            dependencies: ["RNNaverLoginSwift"] + reactHeaders,
            path: "ios",
            exclude: ["RNNaverLogin.swift", "RNNaverLogin.xcodeproj"],
            sources: ["RNNaverLogin.m"],
            publicHeadersPath: "include"
        ),
    ],
    swiftLanguageModes: [.v5]
)
