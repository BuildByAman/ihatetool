package main

import (
	"archive/zip"
	"bytes"
	"embed"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"time"
	"unsafe"

	webview "github.com/jchv/go-webview2"
)

//go:embed bundle.zip
var bundled embed.FS

const localAddress = "127.0.0.1:43761"

func main() {
	runtime.LockOSThread()
	if err := run(); err != nil {
		showError(err)
	}
}

func run() error {
	data, err := bundled.ReadFile("bundle.zip")
	if err != nil {
		return err
	}
	assets, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return err
	}
	profile, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	listener, err := net.Listen("tcp4", localAddress)
	if err != nil {
		return fmt.Errorf("can't open ihatetool's local address. Close any other copy of ihatetool and try again: %w", err)
	}
	server := &http.Server{
		ReadHeaderTimeout: 5 * time.Second,
		MaxHeaderBytes:    16 << 10,
		Handler:           assetHandler(assets, localAddress),
	}
	go func() {
		if err := server.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Print(err)
		}
	}()
	defer server.Close()

	window := webview.NewWithOptions(webview.WebViewOptions{
		DataPath:      filepath.Join(profile, "AmanBlaze", "ihatetool", "WebView2"),
		AutoFocus:     true,
		WindowOptions: webview.WindowOptions{Title: "ihatetool", Width: 1200, Height: 800, Center: true},
	})
	if window == nil {
		return errors.New("ihatetool needs Microsoft Edge WebView2 Runtime. Install the Evergreen Runtime and try again.")
	}
	defer window.Destroy()
	// Preserve the system taskbar and work area while starting maximized.
	showWindow := syscall.NewLazyDLL("user32.dll").NewProc("ShowWindow")
	_, _, _ = showWindow.Call(uintptr(window.Window()), 3) // SW_MAXIMIZE
	window.Navigate("http://" + localAddress + "/")
	window.Run()
	return nil
}

func showError(err error) {
	caption, _ := syscall.UTF16PtrFromString("ihatetool")
	body, convertErr := syscall.UTF16PtrFromString(err.Error())
	if convertErr != nil {
		log.Print(err)
		return
	}
	messageBox := syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")
	_, _, _ = messageBox.Call(0, uintptr(unsafe.Pointer(body)), uintptr(unsafe.Pointer(caption)), 0x10)
}
