// Elm roadmap: shows phone notifications. The push itself carries no text. This reads the news with the person's own sign-in.
var WHAT = { assigned: "assigned you a ticket", sub: "assigned you a sub-task", mention: "mentioned you", comment: "commented on your ticket", due: "moved a due date", status: "changed a status" };
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
function box(k, v) {
  return caches.open("elm").then(function (c) {
    if (v !== undefined) return c.put("./_" + k, new Response(JSON.stringify(v)));
    return c.match("./_" + k).then(function (r) { return r ? r.json() : null; });
  });
}
function windows() { return self.clients.matchAll({ type: "window", includeUncontrolled: true }); }
function show(title, body, tag, key) { return self.registration.showNotification(title, { body: body, tag: tag, icon: "icon-192.png", badge: "badge.png", dir: "auto", data: { key: key || "" } }); }
function news() {
  return box("auth").then(function (a) {
    if (!a || !a.token) return null;
    return Promise.all([fetch(a.api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "notes", token: a.token }) }).then(function (r) { return r.json(); }), box("last")]).then(function (v) {
      if (!v[0] || !v[0].ok) return null;
      var all = v[0].notes, last = v[1] || a.since || "", fresh = all.filter(function (n) { return !n.read && n.at > last; });
      try { if (self.navigator.setAppBadge) self.navigator.setAppBadge(all.filter(function (n) { return !n.read; }).length).catch(function () {}); } catch (x) {}
      return (all.length ? box("last", all[0].at) : Promise.resolve()).then(function () { return fresh; });
    });
  });
}
self.addEventListener("push", function (e) {
  e.waitUntil(windows().then(function (w) {
    var open = w.filter(function (c) { return c.visibilityState === "visible"; }), u = self.navigator.userAgent, ios = /iPhone|iPad/.test(u) || (/Macintosh/.test(u) && !/Chrome|Firefox/.test(u)); // Safari insists on a system message every time
    w.forEach(function (c) { c.postMessage({ elm: "pull" }); });
    if (open.length && !ios) return box("last", new Date().toISOString()); // the app is on screen and shows the message itself
    return news().catch(function () { return null; }).then(function (fresh) {
      if (!fresh || !fresh.length) return show("Elm", "You have something new.", "elm");
      if (fresh.length > 3) return show("Elm", fresh.length + " new notifications. The latest is from " + fresh[0].by + ".", "elm");
      return Promise.all(fresh.reverse().map(function (n) { return show(n.by + " " + (WHAT[n.type] || "made a change"), n.text, n.id, n.key); }));
    });
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close(); var k = (e.notification.data && e.notification.data.key) || "";
  e.waitUntil(windows().then(function (w) {
    if (w.length) { w[0].postMessage({ elm: "open", key: k }); return w[0].focus(); }
    return self.clients.openWindow("./" + (k ? "#t=" + k.replace("|", ".") : ""));
  }));
});
