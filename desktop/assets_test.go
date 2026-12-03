package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func TestAssetHandler(t *testing.T) {
	const host = "127.0.0.1:43761"
	handler := assetHandler(fstest.MapFS{
		"index.html":            {Data: []byte("<h1>Home</h1>")},
		"tools/demo/index.html": {Data: []byte("<h1>Demo</h1>")},
		"tools/demo/index.txt":  {Data: []byte("RSC")},
		"_headers":              {Data: []byte("internal")},
	}, host)
	for _, item := range []struct {
		name, method, path, requestHost, site string
		status                                int
	}{
		{"home", "GET", "/", host, "none", http.StatusOK},
		{"tool", "GET", "/tools/demo/", host, "same-origin", http.StatusOK},
		{"payload", "HEAD", "/tools/demo/index.txt", host, "same-origin", http.StatusOK},
		{"directory", "GET", "/tools/demo", host, "same-origin", http.StatusPermanentRedirect},
		{"cross-site", "GET", "/", host, "cross-site", http.StatusForbidden},
		{"wrong host", "GET", "/", "other.test", "none", http.StatusForbidden},
		{"write", "POST", "/", host, "same-origin", http.StatusMethodNotAllowed},
		{"internal", "GET", "/_headers", host, "same-origin", http.StatusNotFound},
		{"missing", "GET", "/tools/none/", host, "same-origin", http.StatusNotFound},
	} {
		t.Run(item.name, func(t *testing.T) {
			request := httptest.NewRequest(item.method, "http://"+item.requestHost+item.path, nil)
			request.Header.Set("Sec-Fetch-Site", item.site)
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, request)
			if response.Code != item.status {
				t.Fatalf("status %d, want %d", response.Code, item.status)
			}
			if item.status == http.StatusOK && response.Header().Get("Content-Security-Policy") == "" {
				t.Fatal("missing asset security policy")
			}
		})
	}
}
