package com.vox.audio

import android.Manifest
import android.content.ContentUris
import android.content.pm.PackageManager
import android.os.Build
import android.provider.MediaStore
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.io.File

@CapacitorPlugin(
    name = "VoxAudio",
    permissions = [
        Permission(
            alias = "audio",
            strings = [
                Manifest.permission.READ_MEDIA_AUDIO,
                Manifest.permission.READ_EXTERNAL_STORAGE
            ]
        )
    ]
)
class VoxAudioPlugin : Plugin() {

    private fun requiredPermission(): String {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }
    }

    private fun isAudioGranted(): Boolean {
        return ContextCompat.checkSelfPermission(context, requiredPermission()) ==
            PackageManager.PERMISSION_GRANTED
    }

    @PluginMethod
    fun hasPermission(call: PluginCall) {
        val ret = JSObject()
        ret.put("granted", isAudioGranted())
        call.resolve(ret)
    }

    @PluginMethod
    fun requestPermission(call: PluginCall) {
        if (isAudioGranted()) {
            val ret = JSObject()
            ret.put("granted", true)
            call.resolve(ret)
            return
        }
        requestPermissionForAlias("audio", call, "audioPermCallback")
    }

    @PermissionCallback
    private fun audioPermCallback(call: PluginCall) {
        val ret = JSObject()
        ret.put("granted", isAudioGranted() || getPermissionState("audio") == PermissionState.GRANTED)
        call.resolve(ret)
    }

    @PluginMethod
    fun scanDeviceAudios(call: PluginCall) {
        if (!isAudioGranted()) {
            call.reject("Permission READ_MEDIA_AUDIO / READ_EXTERNAL_STORAGE requise.")
            return
        }

        val tracks = JSArray()
        val projection = arrayOf(
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.MIME_TYPE,
            MediaStore.Audio.Media.DATE_ADDED,
            MediaStore.Audio.Media.DATE_MODIFIED,
            MediaStore.Audio.Media.DATA
        )

        val selection = "${MediaStore.Audio.Media.IS_MUSIC} != 0 OR ${MediaStore.Audio.Media.SIZE} > 0"
        val sortOrder = "${MediaStore.Audio.Media.DATE_ADDED} DESC"

        context.contentResolver.query(
            MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
            projection,
            selection,
            null,
            sortOrder
        )?.use { cursor ->
            val idCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID)
            val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME)
            val titleCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE)
            val artistCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST)
            val albumCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM)
            val durationCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION)
            val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE)
            val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE)
            val addedCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_ADDED)
            val modCol = cursor.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_MODIFIED)
            val dataCol = cursor.getColumnIndex(MediaStore.Audio.Media.DATA)

            while (cursor.moveToNext()) {
                val id = cursor.getLong(idCol)
                val contentUri = ContentUris.withAppendedId(
                    MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                    id
                )
                val filePath = if (dataCol >= 0) cursor.getString(dataCol) ?: "" else ""
                val parentDir = if (filePath.isNotEmpty()) File(filePath).parentFile else null
                val folderPath = parentDir?.absolutePath ?: "/Appareil"
                val folderName = parentDir?.name ?: "Appareil"
                val displayName = cursor.getString(nameCol) ?: "audio_$id.mp3"

                val obj = JSObject()
                obj.put("id", id.toString())
                obj.put("uri", contentUri.toString())
                obj.put("path", filePath)
                obj.put("fileName", displayName)
                obj.put("folderName", folderName)
                obj.put("folderPath", folderPath)
                obj.put("title", cursor.getString(titleCol))
                obj.put("artist", cursor.getString(artistCol))
                obj.put("album", cursor.getString(albumCol))
                obj.put("durationMs", cursor.getLong(durationCol))
                obj.put("sizeBytes", cursor.getLong(sizeCol))
                obj.put("mimeType", cursor.getString(mimeCol))
                obj.put("dateAddedSec", cursor.getLong(addedCol))
                obj.put("dateModifiedSec", cursor.getLong(modCol))
                tracks.put(obj)
            }
        }

        val ret = JSObject()
        ret.put("tracks", tracks)
        call.resolve(ret)
    }
}
