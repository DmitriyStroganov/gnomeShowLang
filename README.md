# Layout Badge Over Modal

A small GNOME Shell extension that shows a bright badge with the current keyboard layout above system modal dialogs — most notably the polkit/sudo password prompt.

When GNOME opens a modal dialog, it dims the whole screen and hides the top bar, so there is no way to see which keyboard layout is active while typing a password. This extension keeps a compact `RU` / `US` (or any other layout) badge visible above the dimming layer and updates it live when the layout is switched with `Alt+Shift`.

![Layout Badge Over Modal](screenshot.png)

## Features

- Shows the current keyboard layout short name and full name (e.g. `RU` / `Russian`).
- Appears only while a system modal dialog is actually visible (polkit password prompt, Alt+F2 run dialog, end-session dialog, etc.) and disappears when it closes.
- Only shown when more than one input source (keyboard layout) is configured in GNOME; with a single layout the badge never appears.
- Sits above the modal dimming layer and never intercepts mouse or keyboard input.
- Updates immediately when the layout changes.
- Works on Wayland and X11, with dark and light Shell themes.

## Compatibility

GNOME Shell 45–50.

## Installation

The extension is distributed through GitHub releases and is not published on extensions.gnome.org.

### From a release ZIP

Download `layout-over-modal@dmitriystroganov.github.io.shell-extension.zip` from the [latest release](https://github.com/DmitriyStroganov/gnomeShowLang/releases/latest).

Via Extension Manager, choose **Install from archive** and select the ZIP file. Or install it from the command line:

```bash
gnome-extensions install --force layout-over-modal@dmitriystroganov.github.io.shell-extension.zip
```

Then log out and log back in (GNOME Shell on Wayland only loads new extensions at session start) and enable it:

```bash
gnome-extensions enable layout-over-modal@dmitriystroganov.github.io
```

### Manual installation

```bash
git clone https://github.com/DmitriyStroganov/gnomeShowLang.git
mkdir -p ~/.local/share/gnome-shell/extensions/layout-over-modal@dmitriystroganov.github.io
cp gnomeShowLang/{metadata.json,extension.js,stylesheet.css} \
  ~/.local/share/gnome-shell/extensions/layout-over-modal@dmitriystroganov.github.io/
gnome-extensions enable layout-over-modal@dmitriystroganov.github.io
```

Log out and log back in after installing or updating.

## Building the extension ZIP

```bash
zip layout-over-modal@dmitriystroganov.github.io.shell-extension.zip \
  metadata.json extension.js stylesheet.css LICENSE
```

## How it works

GNOME Shell's `Main.layoutManager.modalDialogGroup` contains every system modal dialog along with its dimming `Lightbox`. The extension adds its badge directly to `Main.layoutManager.uiGroup`, above `modalDialogGroup`, and watches the `visible` property of every child of `modalDialogGroup`. That is important because some dialogs (`RunDialog`, `EndSessionDialog`) stay in the group as hidden children for the entire session.

The current layout is read from `InputSourceManager` in `ui/status/keyboard.js`. The extension also listens to its `sources-changed` signal and hides the badge whenever only one input source is configured.

## Limitations

- Only system modal dialogs are covered, not regular application windows that ask for a password.
- The badge is positioned on the primary monitor just below the top bar.
- Hidden persistent dialogs are ignored; the badge follows real visibility.
- GNOME Shell 45–50 are listed as supported; it has been primarily tested on GNOME Shell 50 (Ubuntu 26.04, Wayland).

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).
