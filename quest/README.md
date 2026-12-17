# Vanilla VR for Meta Quest (the APK)

The app opens the live game straight in VR, using the VR web engine built into every Quest.

## Changing the game
Edit `index.html` as always and upload it. The app gets the change by itself: no new APK needed.

## Making a new APK
Only needed if the app itself changes (its name, icon, or permissions, all in `app.json` and `../icons`).

1. `npm install` (the first time)
2. `npm run build`
3. The new APK is in `out/`. The version number goes up by itself, and it installs over the old one.

It needs a JDK 17 and an Android SDK. It finds the ones that come with Unity's Android support.

## The signing key
`signing/` holds the key and its password. It is never uploaded (see `.gitignore`).
**Keep a copy somewhere safe.** Without it, nobody can make an update that installs over the app people already have.

## The website's side
`assetlinks.json` has to be at `https://noahthe1st4-cloud.github.io/.well-known/assetlinks.json`.
The headset checks it to see that the app and the website belong together. Without it the app shows black and closes.

## Installing
Turn on Developer Mode for the headset, then install the APK with SideQuest, Meta Quest Developer Hub, or
`adb install -r VanillaVR-x.apk`. It shows up in the app library under Unknown Sources.
