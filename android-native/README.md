# VOX Android Native (scan automatique MediaStore)

Le code JavaScript de VOX est déjà prêt à détecter automatiquement le plugin natif Android `VoxAudio` (`window.Capacitor.Plugins.VoxAudio` ou `window.VoxAndroidAudio`) pour afficher **toutes les musiques et audios du téléphone automatiquement** sans sélection manuelle de fichiers.

## Étapes pour générer l’APK Android (sur un ordinateur avec Android Studio)

1. Installer Capacitor et ajouter la plateforme Android :
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   cp android-native/capacitor.config.json ./capacitor.config.json
   npm run build
   npx cap add android
   ```
2. Copier les fichiers natifs prêts à l’emploi :
   - Copier `android-native/VoxAudioPlugin.kt` et `android-native/MainActivity.kt` dans `android/app/src/main/java/com/vox/audio/`.
   - Ajouter les permissions de `android-native/AndroidManifest.permissions.xml` dans `android/app/src/main/AndroidManifest.xml`.
3. Synchroniser et ouvrir dans Android Studio :
   ```bash
   npx cap sync android
   npx cap open android
   ```
4. Compiler et installer l’APK sur votre téléphone (**Build → Build APK(s)**). Au premier lancement de la section musique, Android demandera une seule fois l’autorisation **Musique et audio**, puis **tous** les fichiers audio du téléphone s’afficheront automatiquement.
