import {
  createMobileThemeImportPatch,
  createMobileThemeRemovalPatch,
  MOBILE_THEME_FILE_MAX_BYTES,
  type MobileCustomTheme,
  parseMobileThemeFile,
} from "@t3tools/shared/mobileTheme";
import { T3UIKit } from "app-t3uikit";
import { msg } from "gt-i18n";

import { m } from "../../i18n/messages.ts";
import { t3Platform } from "../../platform/native.ts";
import type { Preferences } from "../../state/preferences.logic.ts";
import { readPreferences, savePreferences } from "../../state/preferences.ts";
import { alert, confirm } from "../../ui/uikit.ts";

async function pickTheme() {
  const { attachments, failedNames } = await new T3UIKit().pickDocuments({
    selectionLimit: 1,
    includeVideos: false,
    maxImageBytes: MOBILE_THEME_FILE_MAX_BYTES,
    maxImageEdge: 0,
    imageMimeTypes: [],
  });
  const [file] = attachments;
  if (!file && failedNames.length === 0) return undefined;
  const platform = t3Platform();
  try {
    if (
      !file ||
      failedNames.length ||
      attachments.length !== 1 ||
      file.sizeBytes > MOBILE_THEME_FILE_MAX_BYTES
    ) {
      return null;
    }
    const text = await platform.readCacheFile(file.path);
    return text ? parseMobileThemeFile(text) : null;
  } finally {
    for (const { path, thumbnailPath } of attachments) {
      void platform.removeCacheFiles(path).catch(() => undefined);
      if (thumbnailPath) void platform.removeCacheFiles(thumbnailPath).catch(() => undefined);
    }
  }
}

export async function saveThemeChanges(
  patch: Partial<Pick<Preferences, "customThemes" | "lightThemeId" | "darkThemeId">>,
) {
  const before = readPreferences();
  try {
    await savePreferences(patch);
  } catch {
    // Saves apply immediately and queue full snapshots. Restore only fields still showing this edit.
    const current = readPreferences();
    if (current.customThemes === (patch.customThemes ?? before.customThemes)) {
      await savePreferences({
        customThemes: before.customThemes,
        lightThemeId:
          current.lightThemeId === patch.lightThemeId ? before.lightThemeId : current.lightThemeId,
        darkThemeId:
          current.darkThemeId === patch.darkThemeId ? before.darkThemeId : current.darkThemeId,
      }).catch(() => undefined);
    }
    alert(m(msg("Could not save theme changes")), "");
  }
}

export async function importTheme() {
  const theme = await pickTheme().catch(() => null);
  if (theme === undefined) return;
  if (!theme) {
    alert(
      m(msg("Could not import theme")),
      m(msg("Choose a theme JSON file exported from T3 Code.")),
    );
    return;
  }
  const existing = readPreferences().customThemes.find((entry) => entry.id === theme.id);
  if (existing) {
    const confirmed = await confirm({
      title: m(msg("Replace theme?")),
      message: existing.label,
      confirmText: m(msg("Replace")),
      destructive: true,
    });
    if (!confirmed) return;
  }
  await saveThemeChanges(createMobileThemeImportPatch(readPreferences(), theme));
}

export async function removeTheme(theme: MobileCustomTheme) {
  const confirmed = await confirm({
    title: m(msg("Remove theme?")),
    message: theme.label,
    confirmText: m(msg("Remove")),
    destructive: true,
  });
  if (confirmed) await saveThemeChanges(createMobileThemeRemovalPatch(readPreferences(), theme.id));
}
