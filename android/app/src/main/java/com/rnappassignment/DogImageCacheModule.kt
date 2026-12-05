package com.rnappassignment

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class DogImageCacheModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val executor = Executors.newFixedThreadPool(4)

  override fun getName(): String = "DogImageCache"

  private fun cacheDir(): File {
    val dir = File(reactApplicationContext.cacheDir, "dog_image_cache")
    if (!dir.exists()) {
      dir.mkdirs()
    }
    return dir
  }

  private fun sanitizedFilename(cacheKey: String): String {
    val clean = cacheKey.replace(Regex("[^a-zA-Z0-9_-]"), "_")
    return "$clean.img"
  }

  private fun stripFileScheme(path: String): String {
    return if (path.startsWith("file://")) path.removePrefix("file://") else path
  }

  @ReactMethod
  fun downloadToCache(urlString: String, cacheKey: String, promise: Promise) {
    executor.execute {
      try {
        val destFile = File(cacheDir(), sanitizedFilename(cacheKey))
        if (destFile.exists() && destFile.length() > 0L) {
          val result = Arguments.createMap().apply {
            putString("localPath", "file://${destFile.absolutePath}")
            putDouble("byteSize", destFile.length().toDouble())
          }
          promise.resolve(result)
          return@execute
        }

        var currentUrl = urlString
        var connection: HttpURLConnection? = null
        var redirects = 0
        while (redirects < 5) {
          val url = URL(currentUrl)
          val conn = (url.openConnection() as HttpURLConnection).apply {
            connectTimeout = 15000
            readTimeout = 20000
            instanceFollowRedirects = true
          }
          val status = conn.responseCode
          if (status in 300..399) {
            val location = conn.getHeaderField("Location")
            conn.disconnect()
            if (location.isNullOrBlank()) {
              promise.reject("E_REDIRECT", "Redirect without Location header")
              return@execute
            }
            currentUrl = location
            redirects++
          } else {
            connection = conn
            break
          }
        }

        val activeConn = connection
        if (activeConn == null) {
          promise.reject("E_TOO_MANY_REDIRECTS", "Too many redirects")
          return@execute
        }

        try {
          val status = activeConn.responseCode
          if (status !in 200..299) {
            promise.reject("E_HTTP_STATUS", "HTTP $status")
            return@execute
          }

          val tmpFile = File(cacheDir(), "${sanitizedFilename(cacheKey)}.tmp")
          activeConn.inputStream.use { input ->
            FileOutputStream(tmpFile).use { output ->
              input.copyTo(output)
            }
          }
          if (destFile.exists()) {
            destFile.delete()
          }
          if (!tmpFile.renameTo(destFile)) {
            tmpFile.copyTo(destFile, overwrite = true)
            tmpFile.delete()
          }

          val result = Arguments.createMap().apply {
            putString("localPath", "file://${destFile.absolutePath}")
            putDouble("byteSize", destFile.length().toDouble())
          }
          promise.resolve(result)
        } finally {
          activeConn.disconnect()
        }
      } catch (err: Exception) {
        promise.reject("E_DOWNLOAD_FAILED", err.message ?: "Download failed", err)
      }
    }
  }

  @ReactMethod
  fun fileExists(localPath: String, promise: Promise) {
    val exists = File(stripFileScheme(localPath)).exists()
    promise.resolve(exists)
  }

  @ReactMethod
  fun deleteFile(localPath: String, promise: Promise) {
    try {
      File(stripFileScheme(localPath)).delete()
      promise.resolve(null)
    } catch (err: Exception) {
      promise.reject("E_DELETE_FAILED", err.message, err)
    }
  }

  @ReactMethod
  fun clearCacheDir(promise: Promise) {
    try {
      cacheDir().deleteRecursively()
      cacheDir()
      promise.resolve(null)
    } catch (err: Exception) {
      promise.reject("E_CLEAR_FAILED", err.message, err)
    }
  }
}
