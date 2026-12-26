# SingPost Size & Rate Calc

Offline-capable Singapore domestic mail and parcel tier calculator for SingPost **Standard Regular**, **Standard Large**, **Tracked Letterbox**, and **Speedpost Standard / Bulky** rates (2025–2026 official tariffs, effective 1 January 2026, incl. GST).

- **Live URL (pending GH Publisher)**: `https://peterkuo.github.io/sg-singpost-size/`
- **Public Directory**: `https://peterkuo.github.io/webApps/`
- **Region**: Singapore (`SG` only, `(A)`-class region-specific utility)
- **Version**: `v001 · Beta`

## Features

- **Order-independent dimension matching**: Automatically sorts entered `L × W × T` dimensions and evaluates all 5 SingPost domestic tiers (`Standard Regular` S$0.62, `Standard Large` S$0.90, `Tracked Letterbox` S$2.00, `Speedpost Standard` S$6.20, `Speedpost Bulky` S$12.30).
- **Slot & girth visual gauge**: Shows thickness slot fit (`6 mm` / `14 mm` / `65 mm` / `300 mm`), `L + 2W + 2H ≤ 3,000 mm` bulky girth check, and weight limit headroom.
- **Unit switcher & presets**: Switch seamlessly between `mm · g` and `cm · kg`, toggle **Tracked only**, or start from common presets (`DL / C5`, `C4 Doc`, `Letterbox Pkg`, `Speedpost Box`).
- **100% offline & zero upload**: Runs locally in the browser with no external CDNs, no tracking of user inputs, and a portable single-file `offline.html`.

## Privacy & Analytics

- Calculation inputs and preferences stay strictly in local browser storage (`localStorage`).
- On the public GitHub Pages URL only, online page views are counted via GoatCounter (`https://taione.goatcounter.com/count`) without query parameters, inputs, or personal data. Downloaded `offline.html` files never send network requests.

## Local Development & Verification

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## License

MIT License © 2026 TaiOne
