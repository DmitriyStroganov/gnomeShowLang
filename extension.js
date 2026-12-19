// SPDX-License-Identifier: GPL-2.0-or-later
//
// Layout Badge Over Modal — shows the current keyboard layout above
// GNOME Shell modal dialogs.
// Copyright (C) 2026 Dmitriy Stroganov
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 2 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as InputSourceManager from 'resource:///org/gnome/shell/ui/status/keyboard.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class LayoutOverModalExtension extends Extension {
    enable() {
        this._watchedChildren = new Map();
        this._syncId = 0;

        this._shortLabel = new St.Label({
            style_class: 'layout-over-modal-short',
            text: '',
            x_align: Clutter.ActorAlign.CENTER,
        });
        this._nameLabel = new St.Label({
            style_class: 'layout-over-modal-name',
            text: '',
            x_align: Clutter.ActorAlign.CENTER,
        });

        this._box = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._box.add_child(this._shortLabel);
        this._box.add_child(this._nameLabel);

        this._badge = new St.Bin({
            style_class: 'layout-over-modal-badge',
            child: this._box,
            reactive: false,
            can_focus: false,
            visible: false,
            x_align: Clutter.ActorAlign.CENTER,
            y_align: Clutter.ActorAlign.START,
        });

        // Insert directly into uiGroup (not via addChrome) so it sits above
        // modalDialogGroup, where the modal dialog and its dimming lightbox live.
        Main.layoutManager.uiGroup.add_child(this._badge);
        Main.layoutManager.uiGroup.set_child_above_sibling(this._badge, null);

        this._inputSourceManager = InputSourceManager.getInputSourceManager();
        this._sourceChangedId = this._inputSourceManager.connect(
            'current-source-changed', () => {
                this._updateLayout();
            });
        this._sourcesChangedId = this._inputSourceManager.connect(
            'sources-changed', () => {
                this._updateLayout();
                this._queueSync();
            });

        // modalDialogGroup keeps some hidden persistent dialogs around
        // (RunDialog, EndSessionDialog), so watch children's visibility
        // instead of just counting them.
        const group = Main.layoutManager.modalDialogGroup;
        for (const child of group.get_children())
            this._watchChild(child);

        this._modalAddedId = group.connect('child-added', (_group, child) => {
            this._watchChild(child);
            this._queueSync();
        });
        this._modalRemovedId = group.connect('child-removed', (_group, child) => {
            this._unwatchChild(child);
            this._queueSync();
        });

        this._monitorsChangedId = Main.layoutManager.connect(
            'monitors-changed', () => {
                this._updatePosition();
            });

        this._updateLayout();
        this._syncVisibility();
    }

    disable() {
        if (this._syncId) {
            GLib.source_remove(this._syncId);
            this._syncId = 0;
        }
        if (this._sourceChangedId) {
            this._inputSourceManager.disconnect(this._sourceChangedId);
            this._sourceChangedId = 0;
        }
        if (this._sourcesChangedId) {
            this._inputSourceManager.disconnect(this._sourcesChangedId);
            this._sourcesChangedId = 0;
        }
        if (this._modalAddedId) {
            Main.layoutManager.modalDialogGroup.disconnect(this._modalAddedId);
            this._modalAddedId = 0;
        }
        if (this._modalRemovedId) {
            Main.layoutManager.modalDialogGroup.disconnect(this._modalRemovedId);
            this._modalRemovedId = 0;
        }
        if (this._monitorsChangedId) {
            Main.layoutManager.disconnect(this._monitorsChangedId);
            this._monitorsChangedId = 0;
        }

        if (this._watchedChildren) {
            for (const [child, id] of this._watchedChildren)
                child.disconnect(id);
            this._watchedChildren.clear();
            this._watchedChildren = null;
        }

        // Destroy children before their parents, and the badge last.
        this._shortLabel?.destroy();
        this._shortLabel = null;
        this._nameLabel?.destroy();
        this._nameLabel = null;
        this._box?.destroy();
        this._box = null;
        this._badge?.destroy();
        this._badge = null;
        this._inputSourceManager = null;
    }

    _watchChild(child) {
        if (this._watchedChildren.has(child))
            return;
        const id = child.connect('notify::visible', () => {
            this._queueSync();
        });
        this._watchedChildren.set(child, id);
    }

    _unwatchChild(child) {
        const id = this._watchedChildren.get(child);
        if (id === undefined)
            return;
        child.disconnect(id);
        this._watchedChildren.delete(child);
    }

    _queueSync() {
        if (this._syncId || !this._badge)
            return;
        this._syncId = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
            this._syncId = 0;
            this._syncVisibility();
            return GLib.SOURCE_REMOVE;
        });
    }

    _updateLayout() {
        if (!this._shortLabel || !this._nameLabel)
            return;

        const source = this._inputSourceManager?.currentSource;
        const shortName = source?.shortName
            ? source.shortName.toUpperCase()
            : '—';
        const displayName = source?.displayName ?? '';

        this._shortLabel.text = shortName;
        this._nameLabel.text = displayName;
        this._nameLabel.visible = displayName.length > 0;
        this._updatePosition();
    }

    _updatePosition() {
        if (!this._badge)
            return;

        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor)
            return;

        const [, naturalWidth] = this._badge.get_preferred_width(-1);
        const panelHeight = Main.layoutManager.panelBox?.height ?? 32;
        const x = monitor.x + Math.round((monitor.width - naturalWidth) / 2);
        const y = monitor.y + panelHeight + 12;
        this._badge.set_position(x, y);
    }

    _hasVisibleModal() {
        const group = Main.layoutManager.modalDialogGroup;
        if (!group)
            return false;
        return group.get_children().some(child => child.visible);
    }

    _hasMultipleLayouts() {
        const sources = this._inputSourceManager?.inputSources;
        return sources ? Object.keys(sources).length > 1 : false;
    }

    _syncVisibility() {
        if (!this._badge)
            return;

        const show = this._hasMultipleLayouts() && this._hasVisibleModal();

        if (show) {
            this._updateLayout();
            // Keep the badge on top whenever a modal is shown.
            Main.layoutManager.uiGroup.set_child_above_sibling(this._badge, null);
            this._updatePosition();
        }

        this._badge.visible = show;
    }
}
