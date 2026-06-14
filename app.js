const cat_image = document.getElementById("cat_image");
const image_frame = document.querySelector(".image_frame");
const loading_message = document.getElementById("loading_message");
const photo_title = document.getElementById("photo_title");
const photo_author = document.getElementById("photo_author");
const photo_link = document.getElementById("photo_link");
const status_message = document.getElementById("status_message");
const reload_button = document.getElementById("reload_button");
const interval_seconds_input = document.getElementById("interval_seconds");
const auto_refresh_button = document.getElementById("auto_refresh_button");
const countdown_message = document.getElementById("countdown_message");
const search_form = document.getElementById("search_form");
const search_keyword_input = document.getElementById("search_keyword");
const search_button = document.getElementById("search_button");

let auto_refresh_timer = null;
let remaining_seconds = 0;
let is_loading = false;
let shown_photo_urls = new Set();
let current_photo_url = "";
let active_search_keyword = "cat kitten";

document.addEventListener("DOMContentLoaded", () => {
	load_random_cat();
	register_service_worker();
});

reload_button.addEventListener("click", () => {
	load_random_cat();
	reset_countdown();
});

auto_refresh_button.addEventListener("click", () => {
	if (auto_refresh_timer) {
		stop_auto_refresh();
		return;
	}

	start_auto_refresh();
});

search_form.addEventListener("submit", (event) => {
	event.preventDefault();
	const keyword = search_keyword_input.value.trim();

	if (!keyword) {
		status_message.textContent = "検索キーワードを入力してください。";
		return;
	}

	active_search_keyword = keyword;
	shown_photo_urls.clear();
	current_photo_url = "";
	load_random_cat();
	reset_countdown();
});

interval_seconds_input.addEventListener("change", () => {
	if (auto_refresh_timer) {
		reset_countdown();
	}
});

async function load_random_cat() {
	if (is_loading) {
		return;
	}

	is_loading = true;
	set_loading_state(true);

	try {
		const feed = await request_flickr_feed();
		const photos = Array.isArray(feed.items) ? feed.items : [];

		if (photos.length === 0) {
			throw new Error("画像が見つかりませんでした");
		}

		const photo = select_unseen_photo(photos);
		await preload_image(photo.media.m);
		render_photo(photo);
		status_message.textContent = "";
	} catch (error) {
		console.error("Flickr画像の取得に失敗しました", error);
		show_error();
	} finally {
		is_loading = false;
		set_loading_state(false);
	}
}

function select_unseen_photo(photos) {
	let candidates = photos.filter((photo) => {
		return photo.media?.m &&
			photo.media.m !== current_photo_url &&
			!shown_photo_urls.has(photo.media.m);
	});

	if (candidates.length === 0) {
		shown_photo_urls.clear();
		candidates = photos.filter((photo) => {
			return photo.media?.m && photo.media.m !== current_photo_url;
		});
	}

	if (candidates.length === 0) {
		return photos[0];
	}

	return candidates[Math.floor(Math.random() * candidates.length)];
}

function start_auto_refresh() {
	remaining_seconds = get_interval_seconds();
	interval_seconds_input.disabled = true;
	auto_refresh_button.textContent = "自動更新を停止";
	update_countdown_message();
	auto_refresh_timer = window.setInterval(handle_countdown, 1000);
}

function stop_auto_refresh() {
	window.clearInterval(auto_refresh_timer);
	auto_refresh_timer = null;
	remaining_seconds = 0;
	interval_seconds_input.disabled = false;
	auto_refresh_button.textContent = "自動更新を開始";
	countdown_message.textContent = "停止中";
}

function handle_countdown() {
	remaining_seconds -= 1;

	if (remaining_seconds <= 0) {
		remaining_seconds = get_interval_seconds();
		load_random_cat();
	}

	update_countdown_message();
}

function reset_countdown() {
	if (!auto_refresh_timer) {
		return;
	}

	remaining_seconds = get_interval_seconds();
	update_countdown_message();
}

function get_interval_seconds() {
	const seconds = Number.parseInt(interval_seconds_input.value, 10);
	return [10, 20, 30].includes(seconds) ? seconds : 30;
}

function update_countdown_message() {
	countdown_message.textContent = `次の更新まで ${remaining_seconds} 秒`;
}

function request_flickr_feed() {
	return new Promise((resolve, reject) => {
		const callback_name = `flickr_callback_${Date.now()}`;
		const script = document.createElement("script");
		const request_url = create_flickr_feed_url();
		const timeout_id = window.setTimeout(() => {
			cleanup();
			reject(new Error("Flickr APIがタイムアウトしました"));
		}, 10000);

		function cleanup() {
			window.clearTimeout(timeout_id);
			script.remove();
			delete window[callback_name];
		}

		window[callback_name] = (feed) => {
			cleanup();
			resolve(feed);
		};

		script.onerror = () => {
			cleanup();
			reject(new Error("Flickr APIへ接続できませんでした"));
		};
		request_url.searchParams.set("jsoncallback", callback_name);
		request_url.searchParams.set("_", String(Date.now()));
		script.src = request_url;
		document.head.appendChild(script);
	});
}

function create_flickr_feed_url() {
	const request_url = new URL("https://www.flickr.com/services/feeds/photos_public.gne");
	const tags = active_search_keyword.split(/\s+/).filter(Boolean).join(",");

	request_url.search = new URLSearchParams({
		tags,
		tagmode: "all",
		format: "json"
	}).toString();

	return request_url;
}

function preload_image(image_url) {
	return new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = resolve;
		image.onerror = reject;
		image.src = image_url;
	});
}

function render_photo(photo) {
	current_photo_url = photo.media.m;
	shown_photo_urls.add(current_photo_url);
	cat_image.src = photo.media.m;
	cat_image.alt = photo.title || `${active_search_keyword}の検索画像`;
	cat_image.hidden = false;
	loading_message.hidden = true;
	photo_title.textContent = photo.title || "無題の画像";
	photo_author.textContent = format_author(photo.author);
	photo_link.href = photo.link;
}

function format_author(author_text) {
	const match = author_text?.match(/\("(.+)"\)/);
	return match ? `Photo by ${match[1]}` : "Photo from Flickr";
}

function show_error() {
	cat_image.hidden = true;
	loading_message.hidden = false;
	loading_message.textContent = "画像を表示できませんでした";
	status_message.textContent = "通信状態を確認して、もう一度お試しください。";
}

function set_loading_state(is_loading) {
	reload_button.disabled = is_loading;
	search_button.disabled = is_loading;
	image_frame.setAttribute("aria-busy", String(is_loading));

	if (is_loading) {
		cat_image.hidden = true;
		loading_message.hidden = false;
		loading_message.textContent = "画像を読み込んでいます...";
		status_message.textContent = "";
	}
}

function register_service_worker() {
	if ("serviceWorker" in navigator) {
		navigator.serviceWorker.register("./service-worker.js").catch((error) => {
			console.error("Service Workerの登録に失敗しました", error);
		});
	}
}
