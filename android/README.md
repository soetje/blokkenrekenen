# Android APK

The APK is a small WebView wrapper around the live GitHub Pages game. It needs an internet connection to load the game. Game changes published to the website appear in the app when it is opened.

The website's code prompt is a convenience gate only; the public GitHub Release URL is not access-controlled.

The GitHub Actions workflow builds an APK when a tag matching `android-v*` is pushed and attaches it to a GitHub Release. Push `android-v1.0.0` for the first release. The website download button uses the latest release asset.

The workflow-dispatch option builds an APK artifact without publishing a release. APKs are debug-signed by CI; if the native Android wrapper itself is rebuilt, Android may require uninstalling an older APK before installing the new one.
