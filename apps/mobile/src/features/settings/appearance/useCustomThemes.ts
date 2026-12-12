import { AsyncResult } from "effect/reactivity";
import { useGT } from "gt-react-native";
import { useState } from "react";

import * as Dialog from "../../../components/ui/Dialog";
import { removeDocumentPickerCacheFiles } from "../../../lib/composerImages";
import { beginForegroundHandoff } from "../../../lib/foreground-handoff";
import {
  createMobileThemeImportPatch,
  createMobileThemeRemovalPatch,
  MOBILE_THEME_FILE_MAX_BYTES,
  parseMobileThemeFile,
  type MobileCustomTheme,
} from "../../../lib/mobileTheme";
import { saveMobilePreferences } from "../../../state/preferences";
import { useAtomCommand } from "../../../state/use-atom-command";
import { useAppearancePreferences } from "./AppearancePreferencesProvider";

async function pickTheme() {
  const { getDocumentAsync } = await import("expo-document-picker");
  const endHandoff = beginForegroundHandoff();
  const result = await getDocumentAsync({
    type: ["application/json", "text/plain"],
    copyToCacheDirectory: true,
  }).finally(endHandoff);
  if (result.canceled) return undefined;
  const asset = result.assets[0];
  if (!asset) return null;
  try {
    const { File } = await import("expo-file-system");
    const file = new File(asset.uri);
    const size = file.size ?? asset.size;
    if (!size || size > MOBILE_THEME_FILE_MAX_BYTES) return null;
    return parseMobileThemeFile(await file.text());
  } finally {
    await removeDocumentPickerCacheFiles([asset.uri]);
  }
}

export function useCustomThemes() {
  const gt = useGT();
  const { customThemes, themeAppearance } = useAppearancePreferences();
  const [busy, setBusy] = useState(false);
  const save = useAtomCommand(saveMobilePreferences);

  const apply = async (theme: MobileCustomTheme, action: "import" | "remove") => {
    setBusy(true);
    const result = await save({
      transform: (current) => {
        const patch =
          action === "import"
            ? createMobileThemeImportPatch(current, theme)
            : createMobileThemeRemovalPatch(current, theme.id);
        return {
          ...patch,
          themeId: themeAppearance === "dark" ? patch.darkThemeId : patch.lightThemeId,
        };
      },
    }).finally(() => setBusy(false));
    if (AsyncResult.isFailure(result)) Dialog.alert(gt`Could not save theme changes`);
  };

  const importTheme = async () => {
    setBusy(true);
    const theme = await pickTheme().catch(() => null);
    setBusy(false);
    if (theme === undefined) return;
    if (!theme) {
      Dialog.alert(gt`Could not import theme`, gt`Choose a theme JSON file exported from T3 Code.`);
      return;
    }
    const existing = customThemes.find((entry) => entry.id === theme.id);
    if (!existing) {
      await apply(theme, "import");
      return;
    }
    Dialog.confirm({
      title: gt`Replace theme?`,
      message: existing.label,
      confirmText: gt`Replace`,
      destructive: true,
      onConfirm: () => void apply(theme, "import"),
    });
  };

  const removeTheme = (theme: MobileCustomTheme) => {
    Dialog.confirm({
      title: gt`Remove theme?`,
      message: theme.label,
      confirmText: gt`Remove`,
      destructive: true,
      onConfirm: () => void apply(theme, "remove"),
    });
  };

  return { customThemes, busy, importTheme, removeTheme };
}
