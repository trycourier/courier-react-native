package com.courierreactnative

import android.content.Context
import android.content.Intent
import android.util.Log
import com.courier.android.Courier
import com.courier.android.models.CourierTrackingEvent.CLICKED
import com.courier.android.models.CourierTrackingEvent.DELIVERED
import com.courier.android.utils.trackPushNotificationClick
import com.google.firebase.messaging.RemoteMessage

/**
 * Passes push events from the Courier SDK to JavaScript.
 *
 * A tap on a push can launch the app, and then the click arrives before React Native has loaded.
 * This collects events from the moment the activity is created and holds the click until
 * JavaScript is listening for it.
 */
internal object PushNotificationEvents {

  private const val HANDLED_PUSH_IDS = "handled_push_ids"
  private const val MAX_HANDLED_PUSH_IDS = 20

  private var isCollecting = false
  private var module: CourierSystemModule? = null
  private var pendingClick: Map<String, String>? = null

  // Clicks that were handled in trackClick and whose CLICKED event is still to come
  private val handledClicks = mutableListOf<Map<String, String>>()

  @Synchronized
  fun startCollecting() {
    if (isCollecting) return
    isCollecting = true
    Courier.onPushNotificationEvent { event ->
      // An exception here would end the only collector, and with it every later push event
      try {
        when (event.trackingEvent) {
          CLICKED -> onClickedEvent(event.data)
          DELIVERED -> onDelivered(event.data)
        }
      } catch (e: Exception) {
        Log.e("Courier", "Failed to send a push event to React Native", e)
      }
    }
  }

  /** Tracks the tap that launched an activity, unless it was handled before. */
  fun trackLaunch(context: Context, intent: Intent?) {
    // Android recreates an activity with its old intent, for example after it killed the app in
    // the background. The saved ids have to outlive the process to recognize that.
    val id = intent?.pushId()
    if (id == null || id !in handledPushIds(context)) trackClick(context, intent)
  }

  /**
   * Tracks a tap on a push and passes it to JavaScript.
   *
   * The callback runs right away. The CLICKED event only comes after the tracking request, which
   * can take many seconds on a bad connection.
   */
  fun trackClick(context: Context, intent: Intent?) {
    intent?.pushId()?.let { id ->
      val ids = (handledPushIds(context) - id + id).takeLast(MAX_HANDLED_PUSH_IDS)
      preferences(context).edit().putString(HANDLED_PUSH_IDS, ids.joinToString("\n")).apply()
    }
    intent?.trackPushNotificationClick { message -> onTracked(message.data) }
  }

  private fun preferences(context: Context) =
    context.getSharedPreferences("courier_react_native", Context.MODE_PRIVATE)

  private fun handledPushIds(context: Context): List<String> =
    preferences(context).getString(HANDLED_PUSH_IDS, null)?.split("\n") ?: emptyList()

  // Reading extras throws when another app launched this one with a class it doesn't have
  private fun Intent.pushId(): String? = try {
    @Suppress("DEPRECATION")
    extras?.run { keySet().firstNotNullOfOrNull { get(it) as? RemoteMessage } }?.messageId
  } catch (e: Exception) {
    null
  }

  /** Sends push events to this module from now on, starting with a click that is on hold. */
  @Synchronized
  fun listen(module: CourierSystemModule) {
    this.module = module
    pendingClick?.let { module.sendPushNotificationEvent(CourierEvents.Push.CLICKED_EVENT, it) }
    pendingClick = null
  }

  @Synchronized
  fun stopListening(module: CourierSystemModule) {
    if (this.module === module) this.module = null
  }

  @Synchronized
  private fun onTracked(data: Map<String, String>) {
    handledClicks.add(data)
    onClicked(data)
  }

  // Also covers apps that call trackPushNotificationClick themselves
  @Synchronized
  private fun onClickedEvent(data: Map<String, String>) {
    if (!handledClicks.remove(data)) onClicked(data)
  }

  private fun onClicked(data: Map<String, String>) {
    module?.sendPushNotificationEvent(CourierEvents.Push.CLICKED_EVENT, data)
      ?: run { pendingClick = data }
  }

  @Synchronized
  private fun onDelivered(data: Map<String, String>) {
    module?.sendPushNotificationEvent(CourierEvents.Push.DELIVERED_EVENT, data)
  }

}
