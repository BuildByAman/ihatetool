# ihatetool for Windows

## Install and uninstall

1. Choose the x64 or ARM64 ZIP for your PC and extract the complete archive.
2. Run `Install.cmd` to install it for your Windows user. Open ihatetool from the Start menu. The app needs the Microsoft Edge WebView2 Evergreen Runtime.
3. To remove it, close the app and use **Settings > Apps > Installed apps > ihatetool > Uninstall** or the **Uninstall ihatetool** Start menu shortcut. The uninstaller asks whether to delete saved preferences, recent activity and cached files. Quiet uninstall preserves the profile unless you pass `-RemoveData`.

You can run `ihatetool.exe` from the extracted folder without installing. The portable package is unsigned. Cloud builds were cross-compiled. Test launch, installation, upgrades and uninstall on Windows before distributing broadly.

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
2. On Windows, install the Windows SDK and open its developer shell so `MakeAppx.exe` is available. Extract the release ZIP, or use the files in this directory plus the built executable. Run the command with your actual identity values.

```powershell
.\New-StorePackage.ps1 -IdentityName 'YOUR-PACKAGE-IDENTITY' `
  -Publisher 'CN=YOUR-PUBLISHER-ID' `
  -PublisherDisplayName 'YOUR-PUBLISHER-DISPLAY-NAME' `
  -Exe .\ihatetool.exe -Version 1.0.0.0 -Architecture x64
```

Use the ARM64 executable with `-Architecture arm64` for the second package.

3. For sideload testing, sign the MSIX with a test certificate whose subject exactly matches the manifest Publisher. Verify launch, opening a file, downloading a result, update and uninstall on clean Windows machines. Check WebView2 on each supported architecture.
4. In Partner Center, upload the MSIX packages. Complete the Store listing, screenshots, age rating, availability, and privacy policy URL `https://ihatetool.site/privacy/`. The privacy URL must be publicly accessible. Explain the `runFullTrust` capability in certification notes. It is used for the desktop window and loopback server that serves bundled files to WebView2.
5. Submit for certification and review the results in Partner Center. For Store installations, Windows manages install, update and uninstall. The portable ZIP and its setup scripts are intended for direct installs.

No Store package has been submitted.

[MSIX upload requirements](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/upload-app-packages) and [MakeAppx documentation](https://learn.microsoft.com/en-us/windows/msix/package/create-app-package-with-makeappx-tool).
