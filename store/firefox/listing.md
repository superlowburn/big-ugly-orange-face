# Big Ugly Orange Face — Firefox listing

Do not publish from this repository. Paste these fields into addons.mozilla.org when submitting.

- **Name:** Big Ugly Orange Face
- **Add-on URL slug:** big-ugly-orange-face
- **Author:** Automadic
- **Support website:** https://automadic.ai/extensions/
- **Support email:** hello@automadic.ai
- **Homepage:** https://automadic.ai/extensions/
- **License:** MIT
- **Categories:** Appearance; Other
- **Privacy policy:** not required for data collection (`none`); `PRIVACY.md` is in the repo if a reviewer asks
- **Summary (223 characters):**

Frosts likely photos of Donald Trump while you browse. Click the frost to peek, then frost it again. Matching uses captions, filenames, and nearby text, not faces. Ordinary pictures stay visible. Sometimes it gets the eggs.

## Description

Frost photos of Donald Trump while you read the news. Click to peek.

How many photos of Donald Trump does it take to illustrate an article about the price of eggs?

Try zero.

Big Ugly Orange Face puts frosted glass over pictures it thinks are of him. Click the glass if you want to check. Click “Frost again” if, yep, it’s him.

It goes by the caption, filename and other text on the page. Sometimes it gets the eggs. It can miss him, and it can frost the wrong picture. It does not look at faces or upload your images.

Choose the names in Settings. Pause for 15 minutes from the toolbar, or turn it off on one site. The first time you install it, a welcome page on automadic.ai opens. After uninstall, Firefox may open a short goodbye page on the same site. Settings also lists other Automadic extensions.

The extension needs access to the sites you visit to check pictures. It looks at text, not faces. It collects no data.

## Notes for reviewers

- Source and rebuild steps: `FIREFOX.md` / `AMO_SOURCE_README.md` in the source zip.
- No remote code. All scripts ship in the package.
- Data collection: none. Welcome and uninstall pages are ordinary website visits; the extension does not send settings, page content, or browsing activity to those pages.
- Host access is used to inspect media on pages. YouTube, youtube-nocookie, and Vimeo player host permissions gate matching embeds until they are classified or revealed.
