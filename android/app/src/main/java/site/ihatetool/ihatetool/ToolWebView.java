package site.ihatetool.ihatetool;

import android.content.Intent;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.URLConnection;
import java.util.List;
import java.util.Map;

final class ToolWebView extends WebView {
    static final String HOST = "appassets.androidplatform.net";
    static final String ORIGIN = "https://" + HOST;
    private static final String POLICY = "default-src 'self'; base-uri 'none'; object-src 'none'; "
        + "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; "
        + "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; "
        + "media-src 'self' blob: data:; frame-src 'self' blob: data:; connect-src 'self' https: wss: blob: data:";

    private final MainActivity activity;
    private boolean dark;

    ToolWebView(MainActivity activity, boolean dark) {
        super(activity);
        this.activity = activity;
        this.dark = dark;
        setBackgroundColor(dark ? 0xff000000 : 0xfff2f5fa);
        getSettings().setJavaScriptEnabled(true);
        getSettings().setDomStorageEnabled(true);
        getSettings().setAllowFileAccess(false);
        getSettings().setAllowContentAccess(false);
        getSettings().setSupportMultipleWindows(false);
        getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(this, "AndroidExports", java.util.Collections.singleton(ORIGIN),
                (view, message, origin, main, reply) -> {
                    if (main && trusted(origin)) activity.receiveExport(message.getData());
                });
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(this, themeScript(dark), java.util.Collections.singleton(ORIGIN));
        }
        setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (trusted(uri)) return false;
                if (request.isForMainFrame()) {
                    if (request.hasGesture()) activity.openExternal(uri);
                    return true;
                }
                return !"blob".equals(uri.getScheme()) && !"data".equals(uri.getScheme());
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (trusted(Uri.parse(url))) evaluateJavascript(themeScript(ToolWebView.this.dark) + EXPORT_SCRIPT, null);
            }
        });
        setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                                       FileChooserParams params) {
                if (view.getUrl() == null || !trusted(Uri.parse(view.getUrl()))) return false;
                try {
                    Intent picker = params.createIntent();
                    return activity.pickFiles(picker, callback);
                } catch (RuntimeException error) {
                    return false;
                }
            }
        });
        setDownloadListener((url, agent, disposition, mime, length) -> {
            if (getUrl() != null && trusted(Uri.parse(getUrl()))) {
                evaluateJavascript(EXPORT_SCRIPT + "window.ihatetoolExport("
                    + org.json.JSONObject.quote(url) + ","
                    + org.json.JSONObject.quote(android.webkit.URLUtil.guessFileName(url, disposition, mime)) + ");", null);
            }
        });
    }

    void updateTheme(boolean dark) {
        this.dark = dark;
        evaluateJavascript(themeScript(dark), null);
    }

    private static boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && uri.getPort() == -1;
    }

    private WebResourceResponse serve(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!trusted(uri)) return null;
        List<String> segments = uri.getPathSegments();
        if (segments.stream().anyMatch(segment -> segment.equals(".") || segment.equals("..") ||
                segment.contains("/") || segment.contains("\\") || segment.indexOf(0) >= 0)) {
            return empty("Bad Request", 400);
        }
        if (!"GET".equals(request.getMethod())) return empty("Method Not Allowed", 405);
        String relative = android.text.TextUtils.join("/", segments);
        if (relative.isEmpty()) relative = "index.html";
        else if (!segments.get(segments.size() - 1).contains(".")) relative += "/index.html";
        if ("sw.js".equals(relative)) return empty("Not Found", 404);
        String contentType = mime(relative);
        try {
            return new WebResourceResponse(contentType, contentType.startsWith("text/") ? "UTF-8" : null,
                200, "OK", headers(),
                activity.getAssets().open("site/" + relative));
        } catch (IOException error) {
            return empty("Not Found", 404);
        }
    }

    private static Map<String, String> headers() {
        Map<String, String> headers = new java.util.HashMap<>();
        headers.put("Content-Security-Policy", POLICY);
        headers.put("X-Content-Type-Options", "nosniff");
        return headers;
    }

    private static WebResourceResponse empty(String reason, int status) {
        return new WebResourceResponse("text/plain", "UTF-8", status, reason, java.util.Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String path) {
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "text/javascript";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".woff")) return "font/woff";
        if (path.endsWith(".webmanifest")) return "application/manifest+json";
        String mime = URLConnection.guessContentTypeFromName(path);
        return mime == null ? "application/octet-stream" : mime;
    }

    private static String themeScript(boolean dark) {
        return """
            (() => {
              if (window !== window.top) return;
              const theme = '%s';
              localStorage.setItem('everything-theme', theme);
              const apply = () => {
                document.documentElement.dataset.theme = theme;
                document.documentElement.style.colorScheme = theme;
                if (!document.head || document.getElementById('android-shell-style')) return;
                const style = document.createElement('style');
                style.id = 'android-shell-style';
                style.textContent = '.language-header,aside[data-language-nav],aside[aria-label="Main navigation"]{display:none!important}'
                  + 'html.has-language-header{--language-header-height:0px!important}'
                  + 'html{font-family:system-ui,sans-serif} button,input,textarea{font-family:inherit}'
                  + 'main button,main input:not([type=file]),main textarea{border-radius:12px}'
                  + 'main :focus-visible{outline:2px solid #5e71da;outline-offset:2px}';
                document.head.append(style);
                if (location.pathname.startsWith('/tools/')) {
                  const header = '#main header:has(> a:first-child + div + div + span + button)';
                  const clean = document.createElement('style');
                  clean.textContent = header + '{display:flex;height:auto;min-height:0;padding:0;gap:0}'
                    + header + ' > :not(div:nth-child(3)){display:none!important}'
                    + header + ' > div:nth-child(3){display:flex;flex-wrap:wrap;gap:.35rem;margin:0;width:100%;padding:.3rem .55rem;justify-content:flex-end}'
                    + header + ' > div:nth-child(3):empty{display:none}'
                    + header + ':not(:has(>div:nth-child(3)>*)){display:none}';
                  document.head.append(clean);
                }
              };
              if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply, {once:true});
              else apply();
            })();
            """.replace("%s", dark ? "dark" : "light");
    }

    private static final String EXPORT_SCRIPT = """
        (() => {
          if (window !== window.top || window.ihatetoolExport || !window.AndroidExports) return;
          const send = (value) => window.AndroidExports.postMessage(JSON.stringify(value));
          let busy = false;
          window.ihatetoolExport = async (url, name) => {
            if (busy) return;
            let parsed;
            try { parsed = new URL(url, location.href); } catch { return; }
            if (!(parsed.origin === location.origin || parsed.protocol === 'data:')) return;
            busy = true;
            try {
              const response = await fetch(parsed.href);
              if (!response.ok) throw new Error();
              const blob = await response.blob();
              if (blob.size > 134217728) {
                send({event:'error', text:'Export is larger than 128 MB.'});
                return;
              }
              send({event:'start', name:name || 'ihatetool-export', mime:blob.type, size:blob.size});
              for (let offset = 0; offset < blob.size; offset += 131072) {
                const bytes = new Uint8Array(await blob.slice(offset, offset + 131072).arrayBuffer());
                let binary = '';
                for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
                send({event:'chunk', bytes:btoa(binary)});
              }
              send({event:'finish'});
            } catch {
              send({event:'error', text:'Could not prepare this export.'});
            } finally {
              busy = false;
            }
          };
          document.addEventListener('click', (event) => {
            const anchor = event.target.closest?.('a[download]');
            if (!anchor || !anchor.href) return;
            const url = new URL(anchor.href);
            if (url.origin !== location.origin && url.protocol !== 'data:') return;
            event.preventDefault();
            window.ihatetoolExport(anchor.href, anchor.download);
          }, true);
        })();
        """;
}
