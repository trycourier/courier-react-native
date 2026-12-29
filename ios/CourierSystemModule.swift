//
//  CourierSystemModule.swift
//  courier-react-native
//
//  Created by Michael Miller on 8/27/24.
//

import UIKit
import Courier_iOS
import React

@objc(CourierSystemModule)
public class CourierSystemModule: CourierReactNativeEventEmitter {
    
    private var notificationCenter: NotificationCenter {
        get { return NotificationCenter.default }
    }

    override init() {
        super.init()
        attachObservers()
    }
    
    // MARK: Push Interactions
    
    private func attachObservers() {
        
        notificationCenter.addObserver(
            self,
            selector: #selector(pushNotificationDelivered),
            name: Notification.Name(rawValue: PushEvents.DELIVERED_EVENT),
            object: nil
        )
        
    }

    @objc private func pushNotificationDelivered(notification: Notification) {
        
        guard let message = notification.userInfo else {
            return
        }
        
        self.broadcast(
            name: PushEvents.DELIVERED_EVENT,
            message: message
        )
        
    }
    
    @objc func registerPushNotificationClickedOnKilledState() {
        PushNotificationClicks.shared.listen(self)
    }
    
    public override func invalidate() {
        PushNotificationClicks.shared.stopListening(self)
        super.invalidate()
    }
    
    // MARK: Open App
    
    @objc func openSettingsForApp() {
        DispatchQueue.main.async {
            Courier.openSettingsForApp()
        }
    }
    
    // MARK: Notification Permissions
    
    @objc(getNotificationPermissionStatus:withRejecter:)
    func getNotificationPermissionStatus(resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) -> Void {
        
        Courier.getNotificationPermissionStatus { status in
            resolve(status.name)
        }
        
    }

    @objc(requestNotificationPermission:withRejecter:)
    func requestNotificationPermission(resolve: @escaping RCTPromiseResolveBlock, reject: @escaping RCTPromiseRejectBlock) -> Void {
        
        Courier.requestNotificationPermission { status in
            resolve(status.name)
        }
        
    }
    
    // MARK: Notification Styling
    
    @objc(setIOSForegroundPresentationOptions:)
    func setIOSForegroundPresentationOptions(params: NSDictionary) -> String {
        
        let rawValue = params.toPresentationOptions().rawValue
        NotificationCenter.default.post(
            name: Notification.Name("iosForegroundNotificationPresentationOptions"),
            object: nil,
            userInfo: ["options": rawValue]
        )
        
        return String(describing: rawValue)
        
    }
    
    public override func supportedEvents() -> [String]! {
        return [
            PushEvents.CLICKED_EVENT,
            PushEvents.DELIVERED_EVENT
        ]
    }
    
}

/// Passes push notification clicks to JavaScript.
///
/// A tap on a push can launch the app, and then the app delegate reports the click before React
/// Native has created `CourierSystemModule`. This observes clicks from the moment the app starts
/// and holds the last one until JavaScript is listening for it.
@objc(CourierPushNotificationClicks)
internal final class PushNotificationClicks: NSObject {

    private struct State {
        weak var module: CourierSystemModule?
        var pendingClick: [AnyHashable: Any]?
    }

    static let shared = PushNotificationClicks()

    private let state = Locked(State())

    // Called from CourierReactNativeModule.m when the app starts
    @objc static func startObserving() {
        NotificationCenter.default.addObserver(
            shared,
            selector: #selector(onClick),
            name: Notification.Name(rawValue: PushEvents.CLICKED_EVENT),
            object: nil
        )
    }

    func listen(_ module: CourierSystemModule) {
        let click = state.withValue { state in
            defer { state.pendingClick = nil }
            state.module = module
            return state.pendingClick
        }
        if let click {
            module.broadcast(name: PushEvents.CLICKED_EVENT, message: click)
        }
    }

    func stopListening(_ module: CourierSystemModule) {
        state.withValue { state in
            if state.module === module {
                state.module = nil
            }
        }
    }

    @objc private func onClick(_ notification: Notification) {
        guard let click = notification.userInfo else {
            return
        }
        let module = state.withValue { state in
            if state.module == nil {
                state.pendingClick = click
            }
            return state.module
        }
        module?.broadcast(name: PushEvents.CLICKED_EVENT, message: click)
    }

}
