import UIKit
import WebKit

final class StageViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  private var webView: WKWebView!

  override var prefersStatusBarHidden: Bool { true }
  override var prefersHomeIndicatorAutoHidden: Bool { true }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = UIColor(red: 0.027, green: 0.027, blue: 0.035, alpha: 1.0)

    let config = WKWebViewConfiguration()
    config.allowsInlineMediaPlayback = true
    config.mediaTypesRequiringUserActionForPlayback = []
    config.websiteDataStore = .default()
    config.userContentController.add(self, name: "lyricCanvas")

    webView = WKWebView(frame: view.bounds, configuration: config)
    webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    webView.navigationDelegate = self
    webView.uiDelegate = self
    webView.isOpaque = false
    webView.backgroundColor = view.backgroundColor
    webView.scrollView.contentInsetAdjustmentBehavior = .never
    webView.scrollView.bounces = false
    webView.customUserAgent =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"

    view.addSubview(webView)
    loadStage()
  }

  func loadStage() {
    if let url = URL(string: "http://127.0.0.1:5173/") {
      webView.load(URLRequest(url: url))
    }
  }

  // MARK: - JS Bridge (Syncs Live Lyrics -> Lock Screen Live Activity & Keeps Screen Awake)
  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    guard let body = message.body as? [String: Any],
          let action = body["action"] as? String else { return }

    switch action {
    case "lyricUpdate":
      let line = (body["line"] as? String) ?? ""
      let track = (body["track"] as? String) ?? ""
      let playing = (body["isPlaying"] as? Bool) ?? false

      DispatchQueue.main.async {
        UIApplication.shared.isIdleTimerDisabled = playing
      }
      if #available(iOS 16.2, *) {
        LiveActivityManager.shared.update(line: line, track: track, isPlaying: playing)
      }
    default:
      break
    }
  }

  // Handle target=_blank OAuth popups in the same WebView
  func webView(
    _ webView: WKWebView,
    createWebViewWith configuration: WKWebViewConfiguration,
    for navigationAction: WKNavigationAction,
    windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    if navigationAction.targetFrame == nil, let url = navigationAction.request.url {
      webView.load(URLRequest(url: url))
    }
    return nil
  }
}
