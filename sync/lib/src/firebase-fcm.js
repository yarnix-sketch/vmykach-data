"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FcmNotifier = void 0;
const messaging_1 = require("firebase-admin/messaging");
const model_1 = require("./model");
class FcmNotifier {
    m = (0, messaging_1.getMessaging)();
    async scheduleChanged(region, group, hash) {
        await this.m.send({
            topic: (0, model_1.topicFor)(region, group, 'data'),
            data: { type: 'schedule_changed', region, group, hash },
            // normal priority: Android доставить у найближче «вікно» Doze, без зайвих пробуджень
            android: { priority: 'normal', ttl: 6 * 3600 * 1000, collapseKey: `s_${region}_${group}` },
            apns: {
                headers: { 'apns-priority': '5', 'apns-push-type': 'background', 'apns-collapse-id': `s_${region}_${group}` },
                payload: { aps: { contentAvailable: true } },
            },
        });
    }
    async nearScheduleChanged(region, group, summary, hash) {
        await this.m.send({
            topic: (0, model_1.topicFor)(region, group, 'alert'),
            // Android: лише дані — сповіщення показує сам додаток з урахуванням режиму сну.
            // hash — щоб додаток узяв саме нову версію, не чекаючи, поки CDN оновить catalog.json
            data: { type: 'schedule_changed_alert', region, group, summary, ...(hash ? { hash } : {}) },
            android: { priority: 'high', collapseKey: `a_${region}_${group}` },
            apns: {
                headers: { 'apns-collapse-id': `a_${region}_${group}` },
                payload: { aps: { alert: { title: `Графік змінився · черга ${group}`, body: summary }, sound: 'default' } },
            },
        });
    }
}
exports.FcmNotifier = FcmNotifier;
//# sourceMappingURL=firebase-fcm.js.map