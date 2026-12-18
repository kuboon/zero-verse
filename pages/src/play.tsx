import { renderToString } from "remix/ui/server";
import { createHtmlResponse } from "remix/response/html";
import { routes } from "./routes.ts";

/**
 * The `/play` page: the zeroverse viewer, which runs the engine and the wasm
 * component brains in the browser.
 *
 * This is a standalone full-screen app document, not the shared `page()` shell —
 * the viewer brings its own header/controls and dark styling (`static/play/`),
 * and its stylesheet targets bare `header`/`main`/`footer` elements. The DOM ids
 * here are the contract with `static/play/app.js`; the script resolves its
 * worker and wasm assets relative to its own URL, so serving it from
 * `static/play/` needs no path configuration.
 */
function Play() {
  return () => (
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, interactive-widget=resizes-content"
        />
        <title>zeroverse play</title>
        <link rel="icon" href={routes.static.href({ path: "favicon.svg" })} />
        <link
          rel="stylesheet"
          href={routes.static.href({ path: "play/style.css" })}
        />
      </head>
      <body>
        <header>
          <h1>
            <a href={routes.home.href()}>zeroverse</a>{" "}
            <span class="sub">play</span>
          </h1>
          <div class="controls" id="runControls">
            <button type="button" id="backToSetup">⚙ 編成に戻る</button>
            <button type="button" id="play" disabled>▶ 実行</button>
            <button type="button" id="step1" disabled>+1月</button>
            <button type="button" id="step12" disabled>+1年</button>
            <label class="speed">
              速度 <input id="speed" type="range" min="0" max="6" value="3" />
              <span id="speedLabel">12 月/秒</span>
            </label>
            <button type="button" id="judge" disabled>⚖ 判定</button>
            <span id="clock">—</span>
          </div>
        </header>

        <div id="banner" class="hidden"></div>

        <div id="setup">
          <section class="setup-card">
            <h2>世界の編成</h2>
            <label>
              シナリオ
              <select id="campaign">
                <optgroup label="キャンペーン（wasm component + 選択 brain）">
                  <option value="campaign-m1">M1 開拓（scenario-m1）</option>
                </optgroup>
                <optgroup label="自由編成">
                  <option value="custom">自由編成（brain × 人数）</option>
                </optgroup>
                <optgroup label="実験再現（brain 内蔵・CLI と同一歴史）">
                  <option value="exp-m1">M1: 交易 vs 自給自足</option>
                  <option value="exp-m2">M2: 貨幣の創発</option>
                  <option value="exp-m2-otc">
                    M2′: 板なし世界の商人（OTC）
                  </option>
                  <option value="exp-m2-mingle">
                    M2″: OTC + mingle（商圏の能動拡大）
                  </option>
                  <option value="exp-m3-open">
                    M3: 教育の市場（公開教師）
                  </option>
                  <option value="exp-m3-secret">
                    M3: 教育の市場（秘匿教師）
                  </option>
                  <option value="exp-m4">M4: 家族と血縁投資</option>
                  <option value="exp-m4-clans-endo">
                    M4: 同族内婚（2 氏族）
                  </option>
                  <option value="exp-m4-clans-exo">M4: 族外婚（2 氏族）</option>
                  <option value="exp-m4-marriage">
                    M4: 婚姻契約（貞節 vs 浮気）
                  </option>
                </optgroup>
              </select>
            </label>
            <label id="brainLabel">
              brain
              <select id="brain">
                <option value="forager">forager（wasm component）</option>
                <option value="idle">idle（何もしない）</option>
              </select>
            </label>
            <div id="brainRowsWrap" class="hidden">
              <span id="brainRows" class="brain-rows"></span>
              <button type="button" id="addBrainRow">＋追加</button>
            </div>
            <div id="instinctWrap" class="hidden">
              <div class="dim">
                ✍️ Instinct スクリプト（brain の行で「instinct」を選ぶと
                この内容で動きます。<a
                  href={routes.docs.show.href({ slug: "instinct" })}
                >
                  言語リファレンス
                </a>）
              </div>
              <textarea
                id="instinctSrc"
                rows={10}
                spellcheck={false}
                autocomplete="off"
              >
              </textarea>
            </div>
            <label id="eraWrap" class="hidden">
              時代
              <select id="era">
                <option value="default">基準（開発パラメータ）</option>
                <option value="hunting">狩猟 — 市場なし・まばら・短命</option>
                <option value="agrarian">農耕 — 村と行商（OTC）</option>
                <option value="industrial">工業 — 板の成立・都市・学校</option>
                <option value="information">
                  情報 — 高流動・知識拡散・中性的な装い
                </option>
              </select>
            </label>
            <label id="scaleWrap" class="hidden">
              規模 ×<input
                id="scale"
                type="number"
                value="1"
                min="1"
                max="10"
                step="1"
              />
            </label>
            <label>
              seed <input id="seed" type="number" value="42" min="0" step="1" />
            </label>
            <button type="button" id="start" class="primary">
              ▶ この世界をはじめる
            </button>
            <p class="dim">
              実行画面の「⚙
              編成に戻る」でいつでもここに戻れます（実行は停止します）。<br />自分の
              brain を書くには{" "}
              <a href={routes.docs.show.href({ slug: "brain-guide" })}>
                brain 作者ガイド
              </a>{" "}
              へ。自由編成で .wasm をアップロードして対戦できます（ファイルは
              どこにも送信されず、ブラウザ内だけで実行されます）
            </p>
          </section>
        </div>

        <main>
          <section class="world">
            <div class="tabs">
              <button type="button" id="tabWorld" class="active">
                🌍 世界
              </button>
              <button type="button" id="tabTree">🌳 系図</button>
            </div>
            <canvas id="world" width="640" height="640"></canvas>
            <div class="legend">
              ○ = 女性（sex&lt;0）　□ = 男性（sex&gt;0）　◇ = 中性　色 =
              health　大きさ = 年齢　桃輪 = 妊娠<br />
              桃線 = 親密度　灰破線 = 母子（全知ビュー。brain には見えない）
            </div>
            <div class="legend" id="roleLegend"></div>
          </section>
          <aside id="inspector">
            <p class="dim">
              human をクリックすると詳細を表示（一時停止中も可）
            </p>
          </aside>
        </main>

        <footer>
          <section class="panel">
            <h2>推移</h2>
            <canvas id="chart" width="560" height="150"></canvas>
            <div class="legend" id="chartLegend"></div>
          </section>
          <section class="panel">
            <h2>年齢分布（生存者）</h2>
            <canvas id="ages" width="560" height="190"></canvas>
            <div class="legend">
              ← 女性（sex&lt;0）　男性（sex&gt;0）→　中央灰 = 中性　5 歳刻み
            </div>
          </section>
          <section class="panel">
            <h2>
              環境ストック <span class="dim">(全知ビュー)</span>
            </h2>
            <div id="env"></div>
          </section>
          <section class="panel">
            <h2>板（先月の気配）</h2>
            <div id="market" class="dim">—</div>
          </section>
        </footer>

        <script
          type="module"
          src={routes.static.href({ path: "play/app.js" })}
        >
        </script>
      </body>
    </html>
  );
}

/** Renders the viewer document to a complete HTML `Response`. */
export async function playPage(): Promise<Response> {
  const html = "<!DOCTYPE html>" + (await renderToString(<Play />));
  return createHtmlResponse(html);
}
