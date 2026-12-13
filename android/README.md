# Fungus for Android (Trusted Web Activity)

The app is `https://fungus.cat` in a Chrome without the address bar, built with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap). `twa-manifest.json` is the only source: the Gradle project is generated from it and is not committed.

## Once per Mac

```bash
npm install -g @bubblewrap/cli
```

```bash
bubblewrap doctor
```

The first run offers to download a JDK 17 and the Android SDK (kept under `~/.bubblewrap`) and asks you to accept the Android licence.

## The upload key, once in the life of the app

Keep it **outside the repo**, its password in a password manager and a copy outside the Mac.

```bash
mkdir -p ~/keys && "$(find ~/.bubblewrap -type f -name keytool | head -1)" -genkeypair -v -keystore ~/keys/fungus-upload.keystore -alias fungus -keyalg RSA -keysize 2048 -validity 10000
```

## Building

The icons are downloaded from the addresses in `twa-manifest.json`. **Until the maskable icon is in `main`** it is not on `fungus.cat`: run the front end (`npm run dev`) and, only for the build, change `https://fungus.cat/assets` to `http://localhost:5173/assets` in the two icon addresses. Do not commit that change.

From `android/`:

```bash
bubblewrap update --skipVersionUpgrade
```

```bash
bubblewrap build --signingKeyPath="$HOME/keys/fungus-upload.keystore"
```

It asks for the password twice (store and key, the same one; the message names `./android.keystore`, the manifest's default, but it signs with the path given) and leaves `app-release-bundle.aab` (for Play) and `app-release-signed.apk` (to install by hand).

## A new version

Raise `appVersionCode` by one on every upload to Play, and `appVersion` with the web's release, then `update` and `build`. Changes to the web itself need none of this: the app shows the site.
