# Changelog

## [0.15.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.14.0...v0.15.0) (2026-12-30)


### Features

* qr code file transfer widget ([#177](https://github.com/AstreliteHQ/localgrid.dev/issues/177)) ([5d4a446](https://github.com/AstreliteHQ/localgrid.dev/commit/5d4a4469c06a7f63e8d3bd85cbf2a28835a23b9a))


### Bug Fixes

* **duplicate-remover:** keep long lists scrolling inside the widget ([#171](https://github.com/AstreliteHQ/localgrid.dev/issues/171)) ([b4cdfab](https://github.com/AstreliteHQ/localgrid.dev/commit/b4cdfabcd5c3c8428c86f81ca5d101f0bf5b9077))

## [0.14.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.13.0...v0.14.0) (2026-12-20)


### Features

* add widget drag and drop animation at init ([#168](https://github.com/AstreliteHQ/localgrid.dev/issues/168)) ([716dd71](https://github.com/AstreliteHQ/localgrid.dev/commit/716dd7117400f4bb12572d7fdd0a702637a21b12))


### Bug Fixes

* **flow:** repaint wires when a dropped widget settles back in place ([#170](https://github.com/AstreliteHQ/localgrid.dev/issues/170)) ([f89b5be](https://github.com/AstreliteHQ/localgrid.dev/commit/f89b5befad7ea640c6c1e1a26e8aeae4ba6de9f0))


### Dependencies

* bump the codemirror group across 1 directory with 7 updates ([#167](https://github.com/AstreliteHQ/localgrid.dev/issues/167)) ([7d370ed](https://github.com/AstreliteHQ/localgrid.dev/commit/7d370ed9044ea673a8f6a47d05e109ae122c2cc9))

## [0.13.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.12.0...v0.13.0) (2026-12-17)


### Features

* **curl-builder:** import an existing curl command ([#164](https://github.com/AstreliteHQ/localgrid.dev/issues/164)) ([6634670](https://github.com/AstreliteHQ/localgrid.dev/commit/6634670bede6c8b583439a63a9fc5cffbd3b4831))
* **curl-builder:** let body and command fill the widget, side by side when wide ([#162](https://github.com/AstreliteHQ/localgrid.dev/issues/162)) ([eb8a3fe](https://github.com/AstreliteHQ/localgrid.dev/commit/eb8a3fe8a2c8378e05948432653460f75b72a858))


### Bug Fixes

* **dashboard:** accept sidebar drops anywhere in the visible grid area ([#160](https://github.com/AstreliteHQ/localgrid.dev/issues/160)) ([6c1bc69](https://github.com/AstreliteHQ/localgrid.dev/commit/6c1bc69edbf33c753a2a7c60812ed36e34b5a213))
* keep scratchpad selection when a drag ends in the padding ([#163](https://github.com/AstreliteHQ/localgrid.dev/issues/163)) ([fcf2934](https://github.com/AstreliteHQ/localgrid.dev/commit/fcf2934410150b2b992fca36a105e5620f8ef211))

## [0.12.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.11.0...v0.12.0) (2026-12-04)


### Features

* **dashboard:** import and export dashboards as JSON files ([#154](https://github.com/AstreliteHQ/localgrid.dev/issues/154)) ([d4be079](https://github.com/AstreliteHQ/localgrid.dev/commit/d4be079447c9220b1c7f84f15f597433360144ac))
* **dashboard:** showcase newer widgets in the default dashboards ([#157](https://github.com/AstreliteHQ/localgrid.dev/issues/157)) ([10181b8](https://github.com/AstreliteHQ/localgrid.dev/commit/10181b8eaf3d30e610ea25fb8221ad41a1208171))
* **unit-converter:** add optional per-time denominator for rate conversion ([#149](https://github.com/AstreliteHQ/localgrid.dev/issues/149)) ([9e6556a](https://github.com/AstreliteHQ/localgrid.dev/commit/9e6556a8c30ed53d8a2ab4dd7b8f796b5c64a040))
* **widgets:** add Icon Picker widget for Lucide icons ([#152](https://github.com/AstreliteHQ/localgrid.dev/issues/152)) ([42c9d3f](https://github.com/AstreliteHQ/localgrid.dev/commit/42c9d3fbe7137e707d9bcc4fc394fc24fb6ac183))
* **widgets:** add OKLCH color widget ([#151](https://github.com/AstreliteHQ/localgrid.dev/issues/151)) ([71a26de](https://github.com/AstreliteHQ/localgrid.dev/commit/71a26de8093adcc1225c710555e8c9a3ca06e69e))


### Bug Fixes

* **dashboard:** place duplicated widgets in the first free slot beside the original ([#148](https://github.com/AstreliteHQ/localgrid.dev/issues/148)) ([70dc10b](https://github.com/AstreliteHQ/localgrid.dev/commit/70dc10bef5b31e5862419d85cc78e9e14e292ecf))
* **widgets:** drop flow ports from OKLCH Color and Icon Picker ([#153](https://github.com/AstreliteHQ/localgrid.dev/issues/153)) ([74e393d](https://github.com/AstreliteHQ/localgrid.dev/commit/74e393d87ad853a659e72d50fdd34bb058296e11))


### Refactoring

* **widgets:** reorganize widget categories ([#146](https://github.com/AstreliteHQ/localgrid.dev/issues/146)) ([0687e9e](https://github.com/AstreliteHQ/localgrid.dev/commit/0687e9e3aa033b631fb6029a8eabefd17bf592d3))

## [0.11.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.10.0...v0.11.0) (2026-11-14)


### Features

* **scratchpad:** add Remember content option to keep the note as widget data ([#144](https://github.com/AstreliteHQ/localgrid.dev/issues/144)) ([9211d7d](https://github.com/AstreliteHQ/localgrid.dev/commit/9211d7dfe70f72568c263a26ce55bda5a84c8f89))
* widget data settings section ([#143](https://github.com/AstreliteHQ/localgrid.dev/issues/143)) ([aa30606](https://github.com/AstreliteHQ/localgrid.dev/commit/aa30606d542b3bf3b2de491631fa5748fe9e253e))
* widget flows to connect widget inputs and outputs ([#137](https://github.com/AstreliteHQ/localgrid.dev/issues/137)) ([1c9efb0](https://github.com/AstreliteHQ/localgrid.dev/commit/1c9efb09e1bb6a39f108ba2c5522abbaa88bce53))
* **widgets:** add TOML formatter widget ([#142](https://github.com/AstreliteHQ/localgrid.dev/issues/142)) ([553489a](https://github.com/AstreliteHQ/localgrid.dev/commit/553489a182f93de6b8896e797aa28570ccc04d53))

## [0.10.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.9.0...v0.10.0) (2026-11-04)


### Features

* add widget configuration and settings menu ([#133](https://github.com/AstreliteHQ/localgrid.dev/issues/133)) ([b853315](https://github.com/AstreliteHQ/localgrid.dev/commit/b853315ff5570f3a7a73031fea6d05cbc590a33a))
* revamp todo list widget and support long lived tasks in local storage ([#138](https://github.com/AstreliteHQ/localgrid.dev/issues/138)) ([f120bf6](https://github.com/AstreliteHQ/localgrid.dev/commit/f120bf623c69990624b1326922c0c8d9a06fb6c4))
* **security:** restrict network requests with a Content-Security-Policy ([#140](https://github.com/AstreliteHQ/localgrid.dev/issues/140)) ([e6015c3](https://github.com/AstreliteHQ/localgrid.dev/commit/e6015c340a8d9154a82fe7c6c21b631328b44e13))
* **widgets:** add Image Metadata viewer and editor widget ([#135](https://github.com/AstreliteHQ/localgrid.dev/issues/135)) ([41e1c54](https://github.com/AstreliteHQ/localgrid.dev/commit/41e1c543312ee2d44ddd102447f0de0739c331ba))
* **widgets:** align clipboard buttons across Notes, Code Snippet and tree view ([#136](https://github.com/AstreliteHQ/localgrid.dev/issues/136)) ([1320412](https://github.com/AstreliteHQ/localgrid.dev/commit/1320412a38cee6ac2d2586bb62164022c477c7ff))

## [0.9.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.8.0...v0.9.0) (2026-10-23)


### Features

* **notes:** add a button to download the note as a .txt file ([#127](https://github.com/AstreliteHQ/localgrid.dev/issues/127)) ([cced683](https://github.com/AstreliteHQ/localgrid.dev/commit/cced683e88e7509aed59a047247e2913ca9828da))
* **widgets:** add Scratchpad rich text widget with pasted images ([#130](https://github.com/AstreliteHQ/localgrid.dev/issues/130)) ([68c0aa6](https://github.com/AstreliteHQ/localgrid.dev/commit/68c0aa6c32981d34ce71ea8eaf4ce0536739321a))
* **widgets:** add To-Do List widget ([#114](https://github.com/AstreliteHQ/localgrid.dev/issues/114)) ([1f79955](https://github.com/AstreliteHQ/localgrid.dev/commit/1f79955eec82cd43e0ca4981b64719cba9a6ac99))


### Dependencies

* bump the tiptap group with 5 updates ([#132](https://github.com/AstreliteHQ/localgrid.dev/issues/132)) ([622f6da](https://github.com/AstreliteHQ/localgrid.dev/commit/622f6da541964992cfb85a3410592a988bc063ee))

## [0.8.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.7.0...v0.8.0) (2026-10-19)


### Features

* **dashboard:** add a button to duplicate a pinned widget ([#116](https://github.com/AstreliteHQ/localgrid.dev/issues/116)) ([108a0df](https://github.com/AstreliteHQ/localgrid.dev/commit/108a0df819ab49cb90cf52f6d8f319cda350085c))
* **dashboard:** confirm before reloading or closing with dirty widgets ([#123](https://github.com/AstreliteHQ/localgrid.dev/issues/123)) ([f97187b](https://github.com/AstreliteHQ/localgrid.dev/commit/f97187bd2b9d7b29283d4d07c791c67e22223e3f))
* **overlay:** show close button and ignore backdrop clicks for unpinned tools ([#122](https://github.com/AstreliteHQ/localgrid.dev/issues/122)) ([89dc608](https://github.com/AstreliteHQ/localgrid.dev/commit/89dc6082b6a9745d7a78c440ac34585f5a266534))
* **widgets:** add JSON / YAML Diff widget ([#128](https://github.com/AstreliteHQ/localgrid.dev/issues/128)) ([0bd4be1](https://github.com/AstreliteHQ/localgrid.dev/commit/0bd4be1d2b1a46ab73646ae2e97f93a02be9230d))
* **widgets:** add K8s Resource Calculator widget ([#113](https://github.com/AstreliteHQ/localgrid.dev/issues/113)) ([b7ceec8](https://github.com/AstreliteHQ/localgrid.dev/commit/b7ceec8f514fb63a358b4bf0263deef3af9e3af9))
* **widgets:** add Kubeconfig Viewer widget ([#112](https://github.com/AstreliteHQ/localgrid.dev/issues/112)) ([39db39b](https://github.com/AstreliteHQ/localgrid.dev/commit/39db39bd7c4f030f004f9d91742a8b5ebb567119))
* **widgets:** add Matrix Calculator widget ([#52](https://github.com/AstreliteHQ/localgrid.dev/issues/52)) ([0568d70](https://github.com/AstreliteHQ/localgrid.dev/commit/0568d70f64afe966240ebc5896218efed405d832))
* **widgets:** mask Password Generator output with a reveal toggle ([#121](https://github.com/AstreliteHQ/localgrid.dev/issues/121)) ([91600d8](https://github.com/AstreliteHQ/localgrid.dev/commit/91600d8230f0798c146d64081a31dd7e58eb5a1f))


### Dependencies

* bump lucide-react from 1.48.0 to 1.56.0 ([#125](https://github.com/AstreliteHQ/localgrid.dev/issues/125)) ([a02d993](https://github.com/AstreliteHQ/localgrid.dev/commit/a02d99357f3f13baf263b956472b791869ff2a9f))

## [0.7.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.6.0...v0.7.0) (2026-10-14)


### Features

* **widgets:** add resizable split layout and Reuse button to JSON and XML formatters ([#117](https://github.com/AstreliteHQ/localgrid.dev/issues/117)) ([ca97616](https://github.com/AstreliteHQ/localgrid.dev/commit/ca97616141463b769dce1cd03e54f9d3ad6af014))


### Bug Fixes

* publish npm-shrinkwrap.json with the package ([#119](https://github.com/AstreliteHQ/localgrid.dev/issues/119)) ([06952a9](https://github.com/AstreliteHQ/localgrid.dev/commit/06952a9d5b7f7d0eddceff877de9277ab38298de))

## [0.6.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.5.0...v0.6.0) (2026-10-12)


### Features

* **overlay:** add an ephemeral tool to the dashboard with its current content ([#108](https://github.com/AstreliteHQ/localgrid.dev/issues/108)) ([6025de4](https://github.com/AstreliteHQ/localgrid.dev/commit/6025de4fa319bf746af67786858af09abfe8d23d))
* **png-optimizer:** add lossless PNG optimizer widget ([#91](https://github.com/AstreliteHQ/localgrid.dev/issues/91)) ([d8e8dd0](https://github.com/AstreliteHQ/localgrid.dev/commit/d8e8dd09de250f39d1524e2563641e242de8f466))
* **semver:** add SemVer checker widget ([#103](https://github.com/AstreliteHQ/localgrid.dev/issues/103)) ([005eed6](https://github.com/AstreliteHQ/localgrid.dev/commit/005eed6ffa0a012a6fa6cdc54cf479065ffb24b7))
* **widgets:** add Clipboard Inspector widget ([#111](https://github.com/AstreliteHQ/localgrid.dev/issues/111)) ([d358849](https://github.com/AstreliteHQ/localgrid.dev/commit/d358849620d556b08b2d4df8237f57408d34aa7d))
* **widgets:** add Code Snippet widget ([#78](https://github.com/AstreliteHQ/localgrid.dev/issues/78)) ([c664757](https://github.com/AstreliteHQ/localgrid.dev/commit/c6647573fc87b15a840b8760c6364de963a934b1))
* **widgets:** add CSV Viewer widget ([#109](https://github.com/AstreliteHQ/localgrid.dev/issues/109)) ([581e7fe](https://github.com/AstreliteHQ/localgrid.dev/commit/581e7fe7311136f47e4a2bbc29f21b04dd3be3b8))
* **widgets:** add JSON Schema Validator widget ([#104](https://github.com/AstreliteHQ/localgrid.dev/issues/104)) ([d5ee0dc](https://github.com/AstreliteHQ/localgrid.dev/commit/d5ee0dcfa63d5b4e4284c0f6ecaee153209260bb))


### Bug Fixes

* **chart-generator:** keep data pane visible, add pie legend, make values clearable ([#101](https://github.com/AstreliteHQ/localgrid.dev/issues/101)) ([19dd420](https://github.com/AstreliteHQ/localgrid.dev/commit/19dd420d5c919577b84df3282f37a940e056c229))
* **command-palette:** search descriptions too, matching the sidebar ([#107](https://github.com/AstreliteHQ/localgrid.dev/issues/107)) ([689fe91](https://github.com/AstreliteHQ/localgrid.dev/commit/689fe916c1be70527d0c51fba5e5906de1939b55))
* **content-type-detector:** stop crashing on input LZ-String throws on ([#105](https://github.com/AstreliteHQ/localgrid.dev/issues/105)) ([49dbf99](https://github.com/AstreliteHQ/localgrid.dev/commit/49dbf990dabd2b51cfefeeaac73678f2233d8b4e))
* **world-clock:** keep city list visible in map mode and tint timeline hover ([#102](https://github.com/AstreliteHQ/localgrid.dev/issues/102)) ([1a0ef93](https://github.com/AstreliteHQ/localgrid.dev/commit/1a0ef939e0768940ef3e8c4621e9752a6d74db23))


### Dependencies

* bump the codemirror group across 1 directory with 5 updates ([#110](https://github.com/AstreliteHQ/localgrid.dev/issues/110)) ([10a7b41](https://github.com/AstreliteHQ/localgrid.dev/commit/10a7b41ba4a4cd93accc27f76cfc9a1d7569566d))
* bump the lezer group across 1 directory with 3 updates ([#100](https://github.com/AstreliteHQ/localgrid.dev/issues/100)) ([04952cb](https://github.com/AstreliteHQ/localgrid.dev/commit/04952cb496cf1510884ca99cb7319eb283675d71))

## [0.5.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.4.0...v0.5.0) (2026-10-03)


### Features

* **widgets:** add Chart Generator widget ([#54](https://github.com/AstreliteHQ/localgrid.dev/issues/54)) ([c39e744](https://github.com/AstreliteHQ/localgrid.dev/commit/c39e7441be41e8c50f042e14243a727f0cb2233a))
* **widgets:** add Merge PDFs widget ([#72](https://github.com/AstreliteHQ/localgrid.dev/issues/72)) ([710e458](https://github.com/AstreliteHQ/localgrid.dev/commit/710e4589ace5d39e7a97ad7c0fd0249b06aadbd2))
* **widgets:** add Split PDF widget ([#73](https://github.com/AstreliteHQ/localgrid.dev/issues/73)) ([ac74cfa](https://github.com/AstreliteHQ/localgrid.dev/commit/ac74cfa0c09077177e15b7e917c05afc0800aef2))
* **widgets:** add Watermark widget ([#75](https://github.com/AstreliteHQ/localgrid.dev/issues/75)) ([5490f31](https://github.com/AstreliteHQ/localgrid.dev/commit/5490f3121687d383ee2ca15806a12a7de56ee185))
* **world-clock:** add timeline view with one hour strip per city ([#77](https://github.com/AstreliteHQ/localgrid.dev/issues/77)) ([d9c0ca7](https://github.com/AstreliteHQ/localgrid.dev/commit/d9c0ca7a3c5b2bb57f5fe76e8ef33076fdec3197))


### Refactoring

* **pdf:** migrate PDF widgets from pdf-lib to @cantoo/pdf-lib ([#90](https://github.com/AstreliteHQ/localgrid.dev/issues/90)) ([955d44d](https://github.com/AstreliteHQ/localgrid.dev/commit/955d44dfbd29f384bead7f58aad022ea5ef40c65))

## [0.4.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.3.0...v0.4.0) (2026-09-28)


### Features

* add clipboard features to image converter widget ([#60](https://github.com/AstreliteHQ/localgrid.dev/issues/60)) ([f3dd75b](https://github.com/AstreliteHQ/localgrid.dev/commit/f3dd75ba7477b5b89ce2381c1bfd98bd79be1150))
* **code-editor:** fill editor with dropped file text ([#74](https://github.com/AstreliteHQ/localgrid.dev/issues/74)) ([20babb6](https://github.com/AstreliteHQ/localgrid.dev/commit/20babb664c7364f7c18e8bcbac910996d896f31f))
* **dashboard:** add a Reset dashboard button ([#58](https://github.com/AstreliteHQ/localgrid.dev/issues/58)) ([6a14744](https://github.com/AstreliteHQ/localgrid.dev/commit/6a14744687d21cb4a1ec412042bef47771cce10f))
* **sidebar:** show the app version discreetly in the footer ([#57](https://github.com/AstreliteHQ/localgrid.dev/issues/57)) ([0f5e712](https://github.com/AstreliteHQ/localgrid.dev/commit/0f5e71259819559465b7a85b10f617294d309080))
* **widgets:** add image converter widget ([cb5a6a9](https://github.com/AstreliteHQ/localgrid.dev/commit/cb5a6a939c335d13f2fcd1edc610a0ffedd7304d))
* **widgets:** add Jinja Template Renderer widget ([#50](https://github.com/AstreliteHQ/localgrid.dev/issues/50)) ([0ff12c5](https://github.com/AstreliteHQ/localgrid.dev/commit/0ff12c56a20eaddf0b00b7b88b8bc63e7eb0ab64))


### Bug Fixes

* **header:** compact header actions on mobile ([#76](https://github.com/AstreliteHQ/localgrid.dev/issues/76)) ([cd14193](https://github.com/AstreliteHQ/localgrid.dev/commit/cd141935c7f0c3ae2926dd0000619d466c32c4ca))
* **image-converter:** address review findings ([a8e5df3](https://github.com/AstreliteHQ/localgrid.dev/commit/a8e5df3079a2e6d012280084748001ab324656fb))
* **image-converter:** include detected format in accessible label ([f2a0cb8](https://github.com/AstreliteHQ/localgrid.dev/commit/f2a0cb8b506e5eea35322375a897f3e9c1cc7463))

## [0.3.0](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.2.2...v0.3.0) (2026-09-21)


### Features

* add qr code generator widget ([#40](https://github.com/AstreliteHQ/localgrid.dev/issues/40)) ([6b68225](https://github.com/AstreliteHQ/localgrid.dev/commit/6b682256b6a643015e7a7192fdab55a3d64c19f4))
* add searchable world clock combobox ([07517c2](https://github.com/AstreliteHQ/localgrid.dev/commit/07517c261044fc2684701be1292eadaa31c71549))
* **widgets:** add big-o estimator widget ([#43](https://github.com/AstreliteHQ/localgrid.dev/issues/43)) ([fb1e078](https://github.com/AstreliteHQ/localgrid.dev/commit/fb1e078ced9abffa31fd24dbdf2e8668ac07f6af))
* **widgets:** add curl command builder widget ([#48](https://github.com/AstreliteHQ/localgrid.dev/issues/48)) ([55b83e9](https://github.com/AstreliteHQ/localgrid.dev/commit/55b83e9a4a049fee0a000772b6865342c9b99c1d))
* **widgets:** add duplicate remover widget ([#42](https://github.com/AstreliteHQ/localgrid.dev/issues/42)) ([5fa2cfc](https://github.com/AstreliteHQ/localgrid.dev/commit/5fa2cfc75f1ed77a61bfa1efb2ebc3f806906f80))
* **widgets:** add Time Zone Calculator widget ([#49](https://github.com/AstreliteHQ/localgrid.dev/issues/49)) ([1008cc6](https://github.com/AstreliteHQ/localgrid.dev/commit/1008cc61ca08e1a9ffa6beaa1d5f9342270726f7))

## [0.2.2](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.2.1...v0.2.2) (2026-09-11)


### Bug Fixes

* widget dropped from sidebar incorrectly placed ([72abd89](https://github.com/AstreliteHQ/localgrid.dev/commit/72abd897297cf38d2b2ec03ae6fa81518c1ba21a))

## [0.2.1](https://github.com/AstreliteHQ/localgrid.dev/compare/v0.2.0...v0.2.1) (2026-09-10)


### Bug Fixes

* allow configurable vite path and publish npm package ([#33](https://github.com/AstreliteHQ/localgrid.dev/issues/33)) ([9715585](https://github.com/AstreliteHQ/localgrid.dev/commit/97155856ca0145c08931635a79acf5742cedb032))

## [0.2.0](https://github.com/DropSnorz/localgrid.dev/compare/v0.1.0...v0.2.0) (2026-09-09)


### Features

* add Certificate Viewer widget ([#10](https://github.com/DropSnorz/localgrid.dev/issues/10)) ([cadc6ea](https://github.com/DropSnorz/localgrid.dev/commit/cadc6eab3fd0739eb72db01df975d599dd3137f6))
* add code mirror code editor component ([9fb7e19](https://github.com/DropSnorz/localgrid.dev/commit/9fb7e19673c68d684ecd9adf0dd540e9d1808cc6))
* add color picker components ([#12](https://github.com/DropSnorz/localgrid.dev/issues/12)) ([94e8e2a](https://github.com/DropSnorz/localgrid.dev/commit/94e8e2a81716eb17b7e6dbfd1988e3c5479e91e1))
* add content type detector widget ([#15](https://github.com/DropSnorz/localgrid.dev/issues/15)) ([bc40a1f](https://github.com/DropSnorz/localgrid.dev/commit/bc40a1f4ed2a654a71f1803a90a462658d5bdec8))
* add Cron widget with plain-English description and next-trigger preview ([2788e70](https://github.com/DropSnorz/localgrid.dev/commit/2788e705363ab937039e86c7efbcebfe4183fcae))
* add Cron widget with plain-English description and next-trigger preview ([8302b2d](https://github.com/DropSnorz/localgrid.dev/commit/8302b2da267997a7962ba481319694171cefa697))
* add dashboard tabs and missing widget unit tests ([5b6461a](https://github.com/DropSnorz/localgrid.dev/commit/5b6461aed2b8cc43137cd84f7b20dec79e104fab))
* add emoji picker widget ([d75a026](https://github.com/DropSnorz/localgrid.dev/commit/d75a026c5e7d03eb5207d207018a83e39d5c1ecc))
* add inivisible character cleaner and token counter widgets ([#19](https://github.com/DropSnorz/localgrid.dev/issues/19)) ([3270349](https://github.com/DropSnorz/localgrid.dev/commit/32703490d979c166bd17ef6a85efd580f07d82dd))
* add JWK Viewer widget ([#11](https://github.com/DropSnorz/localgrid.dev/issues/11)) ([e2d8b36](https://github.com/DropSnorz/localgrid.dev/commit/e2d8b36e28fd51e93ef1ef0dea24ed7e04a3b8f1))
* add log viewer widget ([#20](https://github.com/DropSnorz/localgrid.dev/issues/20)) ([21bd059](https://github.com/DropSnorz/localgrid.dev/commit/21bd059e3e6d3d785a8595fc41d40a32b9d4dc7d))
* add lz-string widget and update share dashbaord schema ([36f90eb](https://github.com/DropSnorz/localgrid.dev/commit/36f90eb62e5a5053897535bd9f3af594eab633ad))
* add Math category with five widgets ([#5](https://github.com/DropSnorz/localgrid.dev/issues/5)) ([a105e90](https://github.com/DropSnorz/localgrid.dev/commit/a105e90a0b347828b6e2e931403a5d46fb2a483f))
* add Notes widget with a collapsible text statistics panel ([35f4849](https://github.com/DropSnorz/localgrid.dev/commit/35f484903ea1cad97cdbe72efed5f066b505ef53))
* add Password Generator widget ([#8](https://github.com/DropSnorz/localgrid.dev/issues/8)) ([abf4244](https://github.com/DropSnorz/localgrid.dev/commit/abf42447d4efe63903f10192dd1a85c166bc0d50))
* add Text Diff widget ([913626f](https://github.com/DropSnorz/localgrid.dev/commit/913626f9c930751dbf9df676ef88fe5b3a5c1657))
* add Timer widget with clock, stopwatch, and countdown ([#14](https://github.com/DropSnorz/localgrid.dev/issues/14)) ([367fcec](https://github.com/DropSnorz/localgrid.dev/commit/367fcecfb8136eff8c40769964e0f5090a55f4ad))
* add WCAG contrast checker widget ([#13](https://github.com/DropSnorz/localgrid.dev/issues/13)) ([1a587cd](https://github.com/DropSnorz/localgrid.dev/commit/1a587cd2f87eda15d7491e920724abd2e87c072a))
* add widget sidebar filter ([63799fa](https://github.com/DropSnorz/localgrid.dev/commit/63799fabc47f3b6adb26783a2a2bde9fecf7c4fd))
* add XML formatter widget ([#22](https://github.com/DropSnorz/localgrid.dev/issues/22)) ([914278e](https://github.com/DropSnorz/localgrid.dev/commit/914278ef06b25e409c36ceb7a269b65cc091b624))
* add YAML ↔ JSON converter widget ([#16](https://github.com/DropSnorz/localgrid.dev/issues/16)) ([547c132](https://github.com/DropSnorz/localgrid.dev/commit/547c1323ca513f175c27870cd69198ddf2a561dd))
* **cron:** animate a relative countdown progress bar per trigger ([a86c82f](https://github.com/DropSnorz/localgrid.dev/commit/a86c82ff06853333413cfdb6844b45ee84d7dd41))
* improve text diff widget for large diff display ([bb358fa](https://github.com/DropSnorz/localgrid.dev/commit/bb358fa97cab51cb88b07e28837282f611297671))
* **widget:** add timeline widget for debugging event order ([#28](https://github.com/DropSnorz/localgrid.dev/issues/28)) ([071ce01](https://github.com/DropSnorz/localgrid.dev/commit/071ce01bb9c981fb5dd1418769994b8c2aa8431a))
* **widget:** add World Clock / timezone converter widget ([#23](https://github.com/DropSnorz/localgrid.dev/issues/23)) ([1e102f6](https://github.com/DropSnorz/localgrid.dev/commit/1e102f627c2f40a9127267362d65bcb8dd952b64))
* **widget:** interactive JSON/XML tree viewer with stats and field hints ([#26](https://github.com/DropSnorz/localgrid.dev/issues/26)) ([8472908](https://github.com/DropSnorz/localgrid.dev/commit/8472908c4aec58fca1a37d0f7dc4ec0b27ad023a))


### Bug Fixes

* improve display and prevent widget close on drag ([#31](https://github.com/DropSnorz/localgrid.dev/issues/31)) ([e2208b7](https://github.com/DropSnorz/localgrid.dev/commit/e2208b7467ecc3f8a0b0df0c5281e4efb8a47e2f))
* minor display and reactive fixes ([1a4495b](https://github.com/DropSnorz/localgrid.dev/commit/1a4495b7b9da55c2dfcd7acd8eef9027173010f8))
