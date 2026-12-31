# Blur Recovery

Rootless Android app for recovering Wireless Debugging and restoring selected ColorOS blur settings.

## Scope and limitations
Android does not provide a universal public API for enabling Wireless Debugging. This app tries only mechanisms available with user-granted permissions and verifies state. It cannot guarantee enablement where ColorOS or Android policy blocks all methods.

One-time setup after pairing a host:
```sh
adb shell pm grant dev.legendjunior.blurrecovery android.permission.WRITE_SECURE_SETTINGS
```
Grant persists across reboot but is revoked on uninstall. Accessibility fallback is optional and user-enabled; some apps may detect enabled accessibility services.

## Method order
- Remember last successful method and try it first.
- Secure Settings attempt: restore Developer Options, set `adb_wifi_enabled`, and verify the observed value.
- Accessibility fallback: user-visible Settings handoff only; this initial build does not blindly tap OEM-specific controls.
- Record success only after the global setting is observed enabled.

ADB pairing credentials are separate from enabling the TLS server. Android chooses a dynamic TLS port; host-side mDNS discovery is needed after every start.

## Selected blur settings
- `system_material_blur_enable=1`
- `animationBlurrySwitch=1`
- `debug.systemui.gaussblur_level=1` and `debug.systemui.anim_level=1` are not attempted by this rootless build because they require a privileged property writer.
- No AOD, DPI, animation tier, or unrelated settings.

## Build
GitHub Actions builds a debug APK for this branch and uploads `blur-recovery-debug-apk`.
