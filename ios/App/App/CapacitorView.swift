import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        ViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

// Swiping in from the left edge goes back, like in any iPhone app. It's only on
// while reading about a pattern or a lesson: on the deck, and anywhere you draw
// or drag, it could take over a swipe that was meant for the chart.
final class ViewController: CAPBridgeViewController {
    private var address: NSKeyValueObservation?

    override func capacitorDidLoad() {
        // This stays on everywhere, because it's also what makes iOS remember how
        // each page looked. Without that, the page behind the swipe is blank white.
        webView?.allowsBackForwardNavigationGestures = true

        address = webView?.observe(\.url, options: .initial) { webView, _ in
            let parts = (webView.url?.path ?? "").split(separator: "/")
            let reading = parts.count == 2 && parts[0] == "learn" && !["practice", "real-charts"].contains(parts[1])
            for case let swipe as UIScreenEdgePanGestureRecognizer in webView.gestureRecognizers ?? [] {
                swipe.isEnabled = reading && swipe.edges == .left
            }
        }
    }
}
