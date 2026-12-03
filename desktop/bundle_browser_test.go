package main

import (
	"archive/zip"
	"net"
	"net/http"
	"os"
	"os/exec"
	"testing"
)

// Exercise the same ZIP and loopback asset handler used by the Windows app.
func TestDesktopBundleBrowser(t *testing.T) {
	mode := os.Getenv("IHATETOOL_DESKTOP_BROWSER_TEST")
	if mode != "1" && mode != "catalog" {
		t.Skip("set IHATETOOL_DESKTOP_BROWSER_TEST=1 to test the generated desktop bundle")
	}
	bundle, err := zip.OpenReader("bundle.zip")
	if err != nil {
		t.Fatal(err)
	}
	defer bundle.Close()
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	host := listener.Addr().String()
	server := &http.Server{Handler: assetHandler(&bundle.Reader, host)}
	defer server.Close()
	go server.Serve(listener)

	script := "../checks/check-browser.cjs"
	if mode == "catalog" {
		script = "../checks/check-tool-mounts.cjs"
	}
	test := exec.Command("node", script)
	test.Env = append(os.Environ(), "IHATETOOL_LOOPBACK_URL=http://"+host)
	test.Stdout = os.Stdout
	test.Stderr = os.Stderr
	if err := test.Run(); err != nil {
		t.Fatal(err)
	}
}
