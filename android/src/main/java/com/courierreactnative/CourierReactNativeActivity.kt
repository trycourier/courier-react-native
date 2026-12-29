package com.courierreactnative

import android.content.Intent
import android.os.Bundle
import com.courier.android.Courier
import com.facebook.react.ReactActivity

open class CourierReactNativeActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {

    Courier.agent = Utils.COURIER_AGENT
    Courier.initialize(this)

    // Before the click below, which React Native hasn't loaded in time to see
    PushNotificationEvents.startCollecting()

    super.onCreate(savedInstanceState)

    PushNotificationEvents.trackLaunch(this, intent)

  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    PushNotificationEvents.trackClick(this, intent)
  }

}
