import UIKit
import WebKit

@main
final class GameApp: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "CloudWhale", sessionRole: session.role)
        configuration.delegateClass = GameScene.self
        return configuration
    }
}

final class GameScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = GameViewController()
        window.makeKeyAndVisible()
        self.window = window
    }

    func sceneWillResignActive(_ scene: UIScene) {
        (window?.rootViewController as? GameViewController)?.pauseGame()
    }
}

/// Keep account cookies and the shared race on the game's own HTTPS origin.
/// A self-contained practice course ships in the bundle for offline launches.
final class GameViewController: UIViewController, WKNavigationDelegate {
    private let gameURL = URL(string: "https://cloudwhale-skyride.cada-official.chatgpt.site/?race=18")!
    private let web: WKWebView = {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.allowsAirPlayForMediaPlayback = false
        configuration.allowsPictureInPictureMediaPlayback = false
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.dataDetectorTypes = []
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.backgroundColor = UIColor(red: 10/255, green: 46/255, blue: 112/255, alpha: 1)
        view.isOpaque = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.scrollView.isScrollEnabled = false
        view.scrollView.pinchGestureRecognizer?.isEnabled = false
        view.isMultipleTouchEnabled = true
        view.scrollView.isMultipleTouchEnabled = true
        view.allowsBackForwardNavigationGestures = false
        view.allowsLinkPreview = false
        return view
    }()

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { [.left, .right, .bottom] }

    override func loadView() {
        view = web
        web.navigationDelegate = self
        loadGame()
    }

    private func loadGame() {
        web.load(URLRequest(url: gameURL, timeoutInterval: 9))
    }

    private func offline() {
        guard let file = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else {
            assertionFailure("Missing bundled web directory")
            return
        }
        web.loadFileURL(file, allowingReadAccessTo: file.deletingLastPathComponent())
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled && webView.url?.isFileURL != true {
            offline()
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadGame()
    }

    func pauseGame() {
        web.evaluateJavaScript("window.dispatchEvent(new Event('blur'))", completionHandler: nil)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        let trusted = url.scheme == "https" && url.host == gameURL.host && (url.port == nil || url.port == 443)
        decisionHandler(trusted || url.isFileURL ? .allow : .cancel)
    }
}
