// A pretend iPhone around the page, in desktop Chromium: Capacitor's own bridge script, the plugin lists read from the
// Swift files, and an answer for each call like the one the Swift gives. So the parts of the app that run only on a phone
// run here too. It shows no notification, watches no place, and opens nothing. A test sets window.phone.
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const PLUGINS = {
  Tidelight: 'ios/App/App/TidelightPlugin.swift',
  Preferences: 'node_modules/@capacitor/preferences/ios/Sources/PreferencesPlugin/PreferencesPlugin.swift',
  LocalNotifications: 'node_modules/@capacitor/local-notifications/ios/Sources/LocalNotificationsPlugin/LocalNotificationsPlugin.swift',
  Share: 'node_modules/@capacitor/share/ios/Sources/SharePlugin/SharePlugin.swift',
};
const headers = Object.entries(PLUGINS).map(([name, file]) => ({
  name,
  methods: ['checkPermissions', 'requestPermissions', 'removeAllListeners'].map((method) => ({ name: method, rtype: 'promise' })).concat({ name: 'addListener' }, { name: 'removeListener' },
    [...read(file).matchAll(/CAPPluginMethod\(name: "(\w+)", returnType: (\w+)\)/g)].map((m) => ({ name: m[1], rtype: m[2] === 'CAPPluginReturnPromise' ? 'promise' : undefined }))),
}));

// `saved` is what the phone's storage holds at the first start. `state` is what else the phone holds then: due, word, messages.
export async function pretendIphone(context, saved = {}, state = {}) {
  await context.addInitScript(([list, first, begin]) => {
    // What outlives a page is kept where a reload can find it.
    const load = (key, usual) => { const raw = sessionStorage.getItem('phone-' + key); return raw !== null ? JSON.parse(raw) : key in begin ? begin[key] : usual; };
    const keep = (key, value) => sessionStorage.setItem('phone-' + key, JSON.stringify(value));
    const without = (all, gone) => all.filter((one) => !gone.some((other) => String(other.id) === String(one.id)));
    const phone = window.phone = {
      calls: [], listeners: {},
      // The alert the phone would report: an object, null for none, 'empty', 'error', or 'silent'. A new object each time it is
      // asked, as over the real bridge.
      get due() { return load('due', null); },
      set due(alert) { keep('due', alert); },
      // Where the app was opened from, kept until the page takes it, and the visit it was about.
      get word() { return load('word', ''); },
      set word(to) { keep('word', to); keep('word-about', phone.due && phone.due.since); },
      messages: load('messages', 'sent'), // how Messages ends, or 'open' while it stays open (phone.endMessages(result) then ends it)
      // It can outlive the page that asked for it. Sent, the phone writes that down itself.
      endMessages(result) { keep('messages-open', false); if (result === 'sent') phone.due = null; if (phone.messagesEnded) phone.messagesEnded({ result }); },
      get saved() { return load('saved', first); },
      get waiting() { return load('waiting', []); },
      get shown() { return load('shown', []); },
      set shown(all) { keep('shown', all); },
      asked: (method) => phone.calls.filter((call) => call.method === method),
      // An alert that no page listens for yet waits for one that does.
      tell(event, data) { const heard = phone.listeners[event]; if (!heard) { if (event === 'placeAlert') keep('untold', data); return; } window.Capacitor.fromNative({ callbackId: heard.callbackId, pluginId: heard.pluginId, methodName: 'addListener', save: true, success: true, data }); },
    };
    const store = (change) => { const all = phone.saved; change(all); keep('saved', all); return {}; };
    const status = () => ({ locationAuthorization: 'always', notificationAuthorization: 'authorized', monitoringAvailable: !load('cannotWatch', false), monitoredCount: 1, maxPlaces: 20, canSendText: true, debugBuild: false, enabled: true, monitoringProblems: {} });
    const answers = {
      Preferences: {
        get: ({ key }) => ({ value: key in phone.saved ? phone.saved[key] : null }),
        set: ({ key, value }) => store((all) => { all[key] = value; }),
        remove: ({ key }) => store((all) => { delete all[key]; }),
        keys: () => ({ keys: Object.keys(phone.saved) }),
      },
      LocalNotifications: {
        checkPermissions: () => ({ display: 'granted' }), requestPermissions: () => ({ display: 'granted' }),
        schedule: ({ notifications }) => { keep('waiting', without(phone.waiting, notifications).concat(notifications)); return { notifications }; },
        getPending: () => ({ notifications: phone.waiting }),
        cancel: ({ notifications }) => { keep('waiting', without(phone.waiting, notifications)); return {}; }, // never one already shown, as on the phone
        // A notification that isn't this plugin's, such as a place alert, has the id -1 here, as on the phone.
        getDeliveredNotifications: () => ({ notifications: phone.shown.map((n) => (typeof n.id === 'number' ? n : { ...n, id: -1 })) }),
        removeDeliveredNotifications: ({ notifications }) => { keep('shown', without(phone.shown, notifications)); return {}; },
      },
      Tidelight: {
        getStatus: status, requestNotificationPermission: () => ({ granted: true }), requestLocationPermission: status,
        // Places that go take their alert with them.
        setPlaces: ({ config }) => { const ids = config.enabled ? config.places.map((place) => 'tidelight.place.' + place.id) : []; keep('shown', phone.shown.filter((n) => typeof n.id === 'number' || ids.includes(n.id))); return status(); },
        getPendingAlert: () => (phone.due === 'error' ? new Error('no answer') : phone.due === 'silent' ? null : phone.due === 'empty' ? {} : phone.due || { none: true }),
        acknowledgeAlert: ({ placeId }) => { if (phone.due && phone.due.placeId === placeId) phone.due = null; return {}; },
        composeMessage: () => {
          if (load('messages-open', false)) return { result: 'open' };
          if (phone.messages !== 'open') return { result: phone.messages };
          keep('messages-open', true);
          return new Promise((done) => { phone.messagesEnded = done; });
        },
        closeScreens: () => ({ shareFolderEmpty: true }), takeLaunchTarget: () => {
          const over = load('word-about', null) !== (phone.due && phone.due.since); // "Send my message" is about one visit
          const target = phone.word === '#app-place-alert-send' && over ? '#app-place-alert' : phone.word;
          phone.word = '';
          return { target };
        },
        shareContactCard: () => (phone.noCard ? new Error('no card') : { completed: true }),
        lockStatus: () => ({ available: true, reason: '', unlocked: true }), healthStatus: () => ({ status: 'notDetermined' }),
        getAudioRoute: () => ({ headphones: false, silentKnown: false }),
      },
    };
    window.webkit = { messageHandlers: { bridge: { postMessage(call) {
      if (call.type !== 'message') return;
      phone.calls.push({ plugin: call.pluginId, method: call.methodName, options: call.options });
      if (call.methodName === 'addListener') {
        phone.listeners[call.options.eventName] = call;
        const untold = call.options.eventName === 'placeAlert' && load('untold', null);
        if (untold) { keep('untold', null); setTimeout(() => phone.tell('placeAlert', untold), 1); }
        return;
      }
      const answer = answers[call.pluginId] && answers[call.pluginId][call.methodName];
      setTimeout(async () => {
        const data = answer ? await answer(call.options || {}) : {};
        if (data === null) return; // a phone that never answers
        const failed = data instanceof Error;
        window.Capacitor.fromNative({ callbackId: call.callbackId, pluginId: call.pluginId, methodName: call.methodName, save: false, success: !failed, data, error: failed ? { message: data.message } : undefined });
      }, 1);
    } } } };
    // Each plugin is there on every page, the website's included, as Capacitor's JSExport.swift puts it there.
    const plugins = Object.fromEntries(list.map(({ name, methods }) => [name, Object.fromEntries(methods.map(({ name: method }) => [method, method === 'addListener'
      ? (event, then) => window.Capacitor.addListener(name, event, then) : (options) => window.Capacitor.nativePromise(name, method, options)]))]));
    window.Capacitor = { DEBUG: false, isLoggingEnabled: false, Plugins: plugins, PluginHeaders: list };
    window.WEBVIEW_SERVER_URL = location.origin;
  }, [headers, saved, state]);
  await context.addInitScript(read('node_modules/@capacitor/ios/Capacitor/Capacitor/assets/native-bridge.js'));
}
