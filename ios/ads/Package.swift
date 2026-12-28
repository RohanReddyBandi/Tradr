// swift-tools-version: 5.9
import PackageDescription

// Google's ads for the phone app. While ads are off, capacitor.config.ts leaves
// this out, so none of it is in the app (npm run ads switches them on).
let package = Package(
    name: "TradrAds",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "TradrAds", targets: ["AdsPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../App/CapApp-SPM/symlinks/capacitor-ios"),
        .package(url: "https://github.com/googleads/swift-package-manager-google-mobile-ads.git", exact: "13.13.0"),
        .package(url: "https://github.com/googleads/swift-package-manager-google-user-messaging-platform.git", exact: "3.1.0")
    ],
    targets: [
        .target(
            name: "AdsPlugin",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "GoogleMobileAds", package: "swift-package-manager-google-mobile-ads"),
                .product(name: "GoogleUserMessagingPlatform", package: "swift-package-manager-google-user-messaging-platform")
            ],
            path: "Sources")
    ]
)
