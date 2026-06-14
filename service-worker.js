const cache_name = "flickr-cat-pwa-v8";
const app_files = [
	"./",
	"./index.html",
	"./style.css",
	"./app.js",
	"./manifest.json",
	"./icon.svg"
];

self.addEventListener("install", (event) => {
	event.waitUntil(caches.open(cache_name).then((cache) => cache.addAll(app_files)));
	self.skipWaiting();
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches.keys().then((keys) => Promise.all(
			keys
				.filter((key) => key !== cache_name)
				.map((key) => caches.delete(key))
		))
	);
	self.clients.claim();
});

self.addEventListener("fetch", (event) => {
	if (event.request.method !== "GET") {
		return;
	}

	if (
		event.request.url.startsWith("https://www.flickr.com/services/feeds/") ||
		event.request.destination === "image"
	) {
		event.respondWith(fetch(event.request));
		return;
	}

	event.respondWith(
		fetch(event.request)
			.then((network_response) => {
				const cached_response = network_response.clone();
				caches.open(cache_name).then((cache) => cache.put(event.request, cached_response));
				return network_response;
			})
			.catch(() => caches.match(event.request))
	);
});
