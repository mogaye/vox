import fs from 'node:fs';
import path from 'node:path';

/**
 * Normalise un chemin local pour comparaison sécurisée multi-OS
 * (insensible à la casse sous Windows, sensible sous macOS/Linux).
 */
export function normalizeForCompare(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * Vérifie strictement qu'un chemin cible se trouve à l'intérieur d'au moins
 * un dossier autorisé par l'utilisateur (prévention de traversée de chemin).
 */
export function isPathWithinAuthorizedFolders(
  targetPath: string,
  authorizedFolderPaths: string[]
): boolean {
  if (!targetPath || authorizedFolderPaths.length === 0) return false;

  let resolvedTarget: string;
  try {
    resolvedTarget = fs.existsSync(targetPath)
      ? fs.realpathSync.native(targetPath)
      : path.resolve(targetPath);
  } catch {
    resolvedTarget = path.resolve(targetPath);
  }

  const targetNorm = normalizeForCompare(resolvedTarget);

  for (const root of authorizedFolderPaths) {
    if (!root) continue;
    let resolvedRoot: string;
    try {
      resolvedRoot = fs.existsSync(root)
        ? fs.realpathSync.native(root)
        : path.resolve(root);
    } catch {
      resolvedRoot = path.resolve(root);
    }
    const rootNorm = normalizeForCompare(resolvedRoot);
    if (targetNorm === rootNorm) return true;
    const prefix = rootNorm.endsWith(path.sep) ? rootNorm : rootNorm + path.sep;
    if (targetNorm.startsWith(prefix)) return true;
  }

  return false;
}

/**
 * Vérifie qu'un nouveau dossier peut être ajouté (existe, est un répertoire).
 */
export function validateFolderForAuthorization(folderPath: string): {
  valid: boolean;
  resolvedPath: string;
  error?: string;
} {
  try {
    const resolved = path.resolve(folderPath);
    if (!fs.existsSync(resolved)) {
      return { valid: false, resolvedPath: resolved, error: 'Le dossier sélectionné est introuvable.' };
    }
    const stat = fs.statSync(resolved);
    if (!stat.isDirectory()) {
      return { valid: false, resolvedPath: resolved, error: 'Le chemin sélectionné n’est pas un dossier.' };
    }
    fs.accessSync(resolved, fs.constants.R_OK);
    return { valid: true, resolvedPath: resolved };
  } catch (err) {
    return {
      valid: false,
      resolvedPath: path.resolve(folderPath),
      error: err instanceof Error ? err.message : 'Accès refusé au dossier.',
    };
  }
}
