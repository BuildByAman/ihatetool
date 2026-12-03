# ihatetool for Windows

## Microsoft Store installation

Once the listing is published, users select **Get** or **Install** in Microsoft Store and open ihatetool when installation finishes. The listing shows installation progress and the app package supplies the ihatetool display name and logo.

To remove a Store install, users select **Uninstall** for ihatetool in Windows Settings and confirm in the Windows prompt. The Store and Windows Settings own their respective screens. The packaged app keeps its WebView2 data in package-local storage so Windows can manage it on removal.

## Windows build downloads

The [Windows packaging workflow](https://github.com/BuildByAman/ihatetool/actions/workflows/windows-package.yml) builds the x64 executable and validates the unsigned MSIX using the Windows SDK. Download the artifact from a successful run. The executable can be launched directly. Upload the MSIX to Partner Center for the reserved ihatetool product. The unsigned package is intended for Store submission.

The bundled website snapshot is pinned in `website-revision.txt`.

## Rebuild

Run `python desktop/build-bundle.py` from the repository root. Run the following from `desktop/` on Windows with Go 1.25 or later. Change `amd64` to `arm64` for the ARM64 build.

```powershell
$env:GOOS = 'windows'
$env:GOARCH = 'amd64'
$env:CGO_ENABLED = '0'
go build -trimpath -ldflags '-s -w -H=windowsgui' -o ihatetool.exe .
```

## Publish to Microsoft Store

1. In [Partner Center](https://partner.microsoft.com/dashboard), create a Windows app submission and reserve the name. In Product identity, copy the package identity name, publisher ID and publisher display name.
2. On Windows, install the Windows SDK and open its developer shell so `MakeAppx.exe` is available. Use the files in this directory plus the built executable. Run the command with your actual identity values.

```powershell
.\New-StorePackage.ps1 -IdentityName 'Amanblaze.ihatetool' `
  -Publisher 'CN=A529C094-804D-4718-8B2D-0324EE0B2EDA' `
  -PublisherDisplayName 'Amanblaze' `
  -Exe .\ihatetool.exe -Version 1.0.0.0 -Architecture x64
```

Use the ARM64 executable with `-Architecture arm64` for the second package.

3. For sideload testing, sign the MSIX with a test certificate whose subject exactly matches the manifest Publisher. Verify launch, opening a file, downloading a result, update and uninstall on clean Windows machines. Check WebView2 on each supported architecture.
4. In Partner Center, upload the MSIX packages. Complete the Store listing, screenshots, age rating, availability, and privacy policy URL `https://ihatetool.site/privacy/`. The privacy URL must be publicly accessible. Explain the `runFullTrust` capability in certification notes. It is used for the desktop window and loopback server that serves bundled files to WebView2.
5. Submit for certification and review the results in Partner Center. For Store installations, Windows manages install, update and uninstall. For certification, verify the Store install and Windows Settings uninstall screens on Windows.

No Store package has been submitted.

[MSIX upload requirements](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/upload-app-packages) and [MakeAppx documentation](https://learn.microsoft.com/en-us/windows/msix/package/create-app-package-with-makeappx-tool).

## Verify file workflows

From the repository root, generate the bundle with `python desktop/build-bundle.py`. Then run the asset-server tests from `desktop/`:

```powershell
go test ./...
$env:IHATETOOL_DESKTOP_BROWSER_TEST = '1'
go test -run TestDesktopBundleBrowser -count=1 -v
$env:IHATETOOL_DESKTOP_BROWSER_TEST = 'catalog'
go test -run TestDesktopBundleBrowser -count=1 -v
Remove-Item Env:IHATETOOL_DESKTOP_BROWSER_TEST
```

The opt-in tests require Playwright and Chromium. On Windows, set `IHATETOOL_CHROMIUM` to a Chromium executable path. They serve the exact ZIP embedded by the Windows build through the app's loopback asset handler. The workflow suite verifies JSON editing, opening PDF files via a picker, saving a merged PDF, and downloading a resized PNG at the requested dimensions. Catalog mode verifies that every tool can start from the desktop bundle.

For the Store release, repeat file picker, drag and drop, editing, Save As, and cancel actions in the signed MSIX on Windows. Confirm the exported files open and retain their contents outside the app. The Chromium suite does not exercise Windows or WebView2 system dialogs. File selection for local tools does not upload files to a server.
