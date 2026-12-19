// Exports every frame of a promo scene on macOS through WebKit, no browser needed.
//   swiftc -O promo/capture.swift -o /tmp/capture
//   /tmp/capture <scene url> <out dir>
// The scene must expose window.promoReady and PROMO.frame(i) -> data URL,
// plus PROMO.FPS and PROMO.DURATION. Serve the repo over http first
// (python3 -m http.server --directory .) so the scene can load its images.
import AppKit
import WebKit

let args = CommandLine.arguments
guard args.count >= 3, let url = URL(string: args[1]) else {
    print("usage: capture <scene url> <out dir>")
    exit(1)
}
let outDir = URL(fileURLWithPath: args[2], isDirectory: true)
try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

final class Capturer: NSObject, WKNavigationDelegate {
    let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 720))
    var total = 0

    func start(_ url: URL) {
        web.navigationDelegate = self
        web.load(URLRequest(url: url))
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        Task { @MainActor in
            do {
                _ = try await web.callAsyncJavaScript("await window.promoReady; return true", contentWorld: .page)
                let n = try await web.callAsyncJavaScript("return Math.round(PROMO.DURATION * PROMO.FPS)", contentWorld: .page) as? Int ?? 0
                total = n
                for i in 0..<n {
                    let s = try await web.callAsyncJavaScript("return PROMO.frame(\(i), 'image/png')", contentWorld: .page) as? String ?? ""
                    guard let comma = s.firstIndex(of: ","), let data = Data(base64Encoded: String(s[s.index(after: comma)...])) else {
                        print("frame \(i) failed"); exit(1)
                    }
                    try data.write(to: outDir.appendingPathComponent(String(format: "f%05d.png", i)))
                    if i % 60 == 0 { print("frame \(i)/\(n)") }
                }
                print("done: \(n) frames")
                exit(0)
            } catch {
                print("error: \(error)")
                exit(1)
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        print("load failed: \(error)"); exit(1)
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        print("load failed: \(error)"); exit(1)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let capturer = Capturer()
capturer.start(url)
app.run()
