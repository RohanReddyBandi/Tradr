import Capacitor
import GoogleMobileAds
import UserMessagingPlatform

// One full-screen ad at a time, from Google AdMob. src/native/ads.ts decides
// when. This asks for consent where the law wants it, fetches the ad ahead of
// time, and shows it. Nothing here contacts Google until `prepare` is called.
@objc(AdsPlugin)
public class AdsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AdsPlugin"
    public let jsName = "Ads"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "prepare", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "choices", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "changeChoices", returnType: CAPPluginReturnPromise)
    ]

    private var ad: InterstitialAd?
    private var fetchedAt = Date.distantPast
    private var preparing = false
    private var started = false
    private var consentChecked = false
    private var showing: CAPPluginCall?

    // Ads go stale an hour after they're fetched.
    private var isReady: Bool { ad != nil && fetchedAt.timeIntervalSinceNow > -55 * 60 }

    // Gets an ad ready for later.
    @objc func prepare(_ call: CAPPluginCall) {
        #if DEBUG
        // Google's practice ad. Tapping real ones in your own app can close your account.
        let unit = "ca-app-pub-3940256099942544/4411468910"
        #else
        let unit = call.getString("unit") ?? ""
        #endif
        Task { @MainActor in
            defer { call.resolve() }
            guard !preparing, !isReady else { return }
            preparing = true
            defer { preparing = false }

            // Whatever goes wrong, there's simply no ad this time.
            do {
                try await checkConsent()
                try await ConsentForm.loadAndPresentIfRequired(from: bridge?.viewController)
                guard ConsentInformation.shared.canRequestAds else { return }
                await start()
                ad = try await InterstitialAd.load(with: unit, request: Request())
                ad?.fullScreenContentDelegate = self
                fetchedAt = .now
            } catch {
                CAPLog.print("No ad:", error.localizedDescription) // only in debug builds
            }
        }
    }

    // Shows the ad that's ready, and answers once it's been closed. `shown` is
    // false if there wasn't one.
    @objc func show(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard isReady, showing == nil, let ad, let screen = bridge?.viewController, screen.presentedViewController == nil else {
                return call.resolve(["shown": false])
            }
            showing = call
            ad.present(from: screen)
        }
    }

    // Is there a choice about ads this person can change? Only once they've been asked.
    @objc func choices(_ call: CAPPluginCall) {
        Task { @MainActor in
            if ConsentInformation.shared.consentStatus != .unknown { try? await checkConsent() }
            call.resolve(["canChange": ConsentInformation.shared.privacyOptionsRequirementStatus == .required])
        }
    }

    @objc func changeChoices(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                try await ConsentForm.presentPrivacyOptionsForm(from: bridge?.viewController)
                ad = nil // it was picked under the old answer
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    // Asks Google what applies where this person is, once each time the app is opened.
    @MainActor private func checkConsent() async throws {
        guard !consentChecked else { return }
        let parameters = RequestParameters()
        #if DEBUG
        // To see what people in Europe are asked: set this in the scheme, or for simctl launch.
        if ProcessInfo.processInfo.environment["ADS_AS_IF_IN_EUROPE"] != nil {
            let settings = DebugSettings()
            settings.geography = .EEA
            parameters.debugSettings = settings
        }
        #endif
        try await ConsentInformation.shared.requestConsentInfoUpdate(with: parameters)
        consentChecked = true
    }

    // Ads for a general audience that aren't based on what you do, for everybody.
    @MainActor private func start() async {
        guard !started else { return }
        started = true
        let settings = MobileAds.shared.requestConfiguration
        settings.maxAdContentRating = .general
        settings.publisherPrivacyPersonalizationState = .disabled
        settings.setPublisherFirstPartyIDEnabled(false)
        UserDefaults.standard.set(true, forKey: "gad_rdp") // the same, under US state laws
        await MobileAds.shared.start()
    }
}

extension AdsPlugin: FullScreenContentDelegate {
    public func adDidDismissFullScreenContent(_ ad: FullScreenPresentingAd) {
        finish(shown: true)
    }

    public func ad(_ ad: FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        finish(shown: false)
    }

    private func finish(shown: Bool) {
        ad = nil // each one can only be shown once
        showing?.resolve(["shown": shown])
        showing = nil
    }
}
