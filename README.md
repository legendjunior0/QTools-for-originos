# Blur Recovery

A rootless Android utility for automatically restoring selected ColorOS/OriginOS blur settings after boot and Wi-Fi reconnection.

## What it does

- Pairs with this same device's Wireless Debugging service using the embedded Kadb client (no PC binary, Shizuku, or continuously running Shizuku process).
- Stores its own ADB host identity in app-private storage.
- After pairing, grants its one-time `WRITE_SECURE_SETTINGS` permission through the local ADB shell and verifies the grant.
- On boot and Wi-Fi reconnect, tries the last successful Wireless Debugging recovery method first, then falls back through secure-settings and user-enabled Accessibility routes.
- Verifies an actual ADB TLS shell connection as UID 2000 before recording a method as successful.
- Applies only the selected blur keys, verifies each write, closes the ADB client session, and can optionally turn Wireless Debugging back off.

## First-time setup

1. Install and open the app.
2. Tap **Pair this device**. The app starts pairing discovery and opens Developer Options.
3. Enable Wireless Debugging if it is off. Open **Pair device with pairing code**.
4. While that screen remains open, pull down notifications and enter its six-digit code in the Blur Recovery notification.
5. After pairing and shell verification, the app grants `WRITE_SECURE_SETTINGS` to itself. This grant persists across reboot and app updates; uninstalling the app revokes it.
6. Enable automatic recovery. Turn on the optional Accessibility fallback only if the direct secure-settings path fails on your ROM.

## Blur keys

- Wallpaper blur: `Settings.System animationBlurrySwitch=1`
- Control Centre blur: `Settings.System system_material_blur_enable=1` and `animationBlurrySwitch=1`
- Control Centre Gaussian blur: `setprop debug.systemui.gaussblur_level 1`
- Live alert blur: `setprop debug.systemui.anim_level 1`

The app reads back every value. The two `debug.systemui.*` properties are temporary debug properties and may be read by SystemUI only when it starts; successful property writes do not guarantee an immediate visual change. Device/OEM support differs. No undocumented blur keys are written.

## Recovery methods

1. Direct `Settings.Global` secure-setting writes, when the one-time permission is present.
2. Accessibility Quick Settings tile activation (user must add the Wireless debugging tile if the ROM does not expose it).
3. Accessibility-driven Developer Options navigation and Wireless Debugging switch activation.

The app remembers only a method that leads to a discovered ADB TLS endpoint and a verified shell session. ADB mDNS connection ports change; the app rediscovers them rather than assuming a fixed port.

No rootless app can override a device policy, a locked-before-first-unlock state, revoked pairing, or a ROM that blocks every method. Accessibility is visible to apps that inspect enabled accessibility services. The app does not hide debugging or evade banking-app checks.

## Build

Pushes to `feature/blur-recovery-app` run GitHub Actions and upload the debug APK as `blur-recovery-debug-apk`.
