package com.courierreactnative

import android.content.Intent
import android.provider.Settings
import com.courier.android.Courier
import com.courier.android.modules.isPushPermissionGranted
import com.courier.android.modules.requestNotificationPermission
import com.courier.android.utils.error
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject

class CourierSystemModule(reactContext: ReactApplicationContext): ReactNativeModule(tag = "System Error", name = "CourierSystemModule", reactContext = reactContext) {

  init {
    PushNotificationEvents.startCollecting()
  }

  override fun invalidate() {
    PushNotificationEvents.stopListening(this)
    super.invalidate()
  }

  @ReactMethod
  fun addListener(type: String?) {
    // Keep: Required for RN built in Event Emitter Calls.
  }

  @ReactMethod
  fun removeListeners(type: Int?) {
    // Keep: Required for RN built in Event Emitter Calls.
  }

  @ReactMethod
  fun registerPushNotificationClickedOnKilledState() {
    PushNotificationEvents.listen(this)
  }

  fun checkIntentForPushNotificationClick(intent: Intent?) {
    PushNotificationEvents.trackClick(reactApplicationContext, intent)
  }

  internal fun sendPushNotificationEvent(eventName: String, data: Map<String, String>) {
    reactApplicationContext.sendEvent(
      eventName = eventName,
      value = buildPushPayload(data)
    )
  }

  private fun buildPushPayload(data: Map<String, String>): String {
    val rawData = data.toMutableMap()
    val payload = mutableMapOf<String, Any?>()
    val baseKeys = listOf("title", "subtitle", "body", "badge", "sound")
    baseKeys.forEach { key ->
      payload[key] = data[key]
      rawData.remove(key)
    }
    for ((key, value) in rawData) {
      payload[key] = value
    }
    payload["raw"] = data
    return JSONObject(payload).toString()
  }

  @ReactMethod
  fun requestNotificationPermission(promise: Promise) {

    activity?.let { act ->
      Courier.shared.requestNotificationPermission(act)
    }

    promise.resolve("unknown")

  }

  @ReactMethod
  fun getNotificationPermissionStatus(promise: Promise) {

    activity?.let { act ->

      val isGranted = Courier.shared.isPushPermissionGranted(act)
      val status = if (isGranted) "authorized" else "denied"
      promise.resolve(status)
      return

    }

    promise.resolve("unknown")

  }

  @ReactMethod(isBlockingSynchronousMethod = true)
  fun openSettingsForApp(): String? {
    val context = reactApplicationContext
    try {
      val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
      intent.data = android.net.Uri.parse("package:" + context.packageName)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    } catch (e: Exception) {
      Courier.shared.client?.error(e.toString())
    }
    return null
  }

}
