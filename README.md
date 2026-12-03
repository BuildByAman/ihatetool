# ihatetool for Windows

This branch contains the Go and WebView2 application, its bundled tool pages, and the MSIX packaging files. The browser bundle in `dist/` is required at build time and is embedded in the executable. Use the [website branch](https://github.com/darkdevil-dev/ihatetool/tree/website) for Cloudflare deployment.

## Build, test and submit

Generate the desktop bundle with `python desktop/build-bundle.py`. Then follow the [Windows release guide](desktop/README.md) to build x64 and ARM64, test the file workflows, package MSIX files, and submit them to Microsoft Partner Center.

Files selected in local tools are processed on the device. The desktop app uses Microsoft Edge WebView2. Cloudflare translation is part of the hosted website. The offline desktop app includes basic menu translations for Hindi, Spanish, and French.

Support: [aman@ihatetool.site](mailto:aman@ihatetool.site).
