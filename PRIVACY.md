# Big Ugly Orange Face Privacy Policy

**Effective date: December 30, 2026**

Big Ugly Orange Face is a browser extension that frosts likely matches for subjects you choose. It works locally in Chrome and Firefox.

## What the extension processes

The extension reads media elements and nearby page information such as descriptions, filenames, captions, links, titles, and video posters. It uses this information only to identify likely subject matches, frost matched media, and show available descriptions. It does not analyze faces, pixels, or video frames.

## Information stored on your device

Browser local storage saves your protection setting, matching words, pause expiry, site exceptions and per-site description preferences. It also keeps a weekly total and week start, not a history of individual matches. The current page count is calculated in memory. Settings remain in your browser profile until you change them, clear the extension's data, or uninstall it.

## Data collection and sharing

Big Ugly Orange Face does not transmit page content, images, browsing activity, or settings to the developer. It has no analytics, advertising, tracking pixels, or developer-operated server and does not download or execute remote code. The extension itself collects no data.

## Welcome and uninstall pages

On first install only, the extension opens https://automadic.ai/extensions/buof/welcome/ in a browser tab. After uninstall, the browser may open https://automadic.ai/extensions/buof/bye/. Those pages are hosted on automadic.ai. Visiting them is a normal website visit; the extension does not send your settings, page content, or browsing activity to those pages. The Firefox add-on declares `data_collection_permissions` of none.

## Embedded videos

The extension can withhold recognized YouTube and Vimeo embeds while it determines whether they match an enabled subject. Unmatched embeds are released automatically. When you reveal a matched embed, your browser contacts the video provider as the page intended. Temporary allow rules expire after 10 seconds and are removed when the item is re-frosted, the page changes, the tab closes, or the extension restarts.

## Permissions

- **storage** saves local preferences.
- **host access** lets the extension inspect media on web pages and gate recognized YouTube and Vimeo embeds.
- **declarativeNetRequestWithHostAccess** withholds recognized embeds until they are classified or revealed.
- **webNavigation** removes temporary video rules when a tab navigates.
