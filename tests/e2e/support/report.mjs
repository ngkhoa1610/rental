/** Turns the results of an end-to-end run into one Vietnamese page that stands alone. */
import { appendFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const escape = (value) =>
  String(value).replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
const plain = (value = "") => value.replace(/\u001b\[[0-9;]*m/g, "");
const seconds = (ms) =>
  ms < 60_000
    ? `${(ms / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây`
    : `${Math.floor(ms / 60_000)} phút ${Math.round((ms % 60_000) / 1000)} giây`;
const labels = {
  passed: "Đạt",
  failed: "Lỗi",
  flaky: "Chập chờn",
  skipped: "Chưa chạy",
};

/** Every test on every screen, in the order of the files. */
function flows(results) {
  const list = [];
  const visit = (suite, area) => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests) {
        const last = test.results.at(-1);
        list.push({
          area,
          title: spec.title,
          screen: test.projectName,
          state:
            { expected: "passed", unexpected: "failed" }[test.status] ??
            test.status,
          duration: test.results.reduce((sum, run) => sum + run.duration, 0),
          steps: last?.steps ?? [],
          // For an unstable test, the reason is in the try that failed.
          failure: test.results.findLast(({ status }) => status !== "passed"),
        });
      }
    for (const child of suite.suites ?? [])
      visit(
        child,
        suite.title.replaceAll("\\", "/") === suite.file ? child.title : area,
      );
  };
  for (const suite of results.suites) visit(suite, suite.title);
  return list;
}

async function flowHtml({ title, screen, state, duration, steps, failure }) {
  const shown = state === "failed" || state === "flaky";
  const errors = shown ? (failure?.errors ?? []) : [];
  const pictures = [];
  if (shown)
    for (const { contentType, path: file } of failure?.attachments ?? [])
      if (contentType === "image/png" && file)
        pictures.push((await readFile(file)).toString("base64"));
  const body = `${
    steps.length
      ? `<ol>${steps.map((step) => `<li class="${step.error ? "bad" : ""}">${escape(step.title)}${step.error ? " (dừng ở đây)" : ""}</li>`).join("")}</ol>`
      : "<p>Một chuỗi thao tác liền mạch, không chia bước.</p>"
  }${errors.map(({ message }) => `<pre>${escape(plain(message).slice(0, 3000))}</pre>`).join("")}${pictures
    .map(
      (data) =>
        `<img alt="Màn hình lúc lỗi" src="data:image/png;base64,${data}">`,
    )
    .join("")}`;
  return `<details${shown ? " open" : ""}><summary><b class="${state}">${labels[state] ?? state}</b><span>${escape(title)}</span><small>${escape(screen)} · ${seconds(duration)}</small></summary>${body}</details>`;
}

const style = `
:root{color-scheme:light;--ink:#2b2020;--soft:#6d5c5c;--line:#e7dcdc;--brand:#660000}
*{box-sizing:border-box}
body{margin:0;padding:32px 20px 64px;background:#fff;color:var(--ink);font:16px/1.55 system-ui,"Segoe UI",Roboto,Arial,sans-serif}
main{max-width:860px;margin:auto}
h1{margin:0 0 4px;font-size:30px;line-height:1.2;color:var(--brand)}
h2{margin:36px 0 8px;font-size:20px}
p{margin:4px 0}.soft,small{color:var(--soft)}
.sum{display:flex;flex-wrap:wrap;gap:12px 32px;margin:20px 0;padding:0}
.sum div{min-width:90px}.sum strong{display:block;font-size:30px;line-height:1.15}
details{border-bottom:1px solid var(--line)}
summary{display:flex;gap:12px;align-items:baseline;padding:10px 0;cursor:pointer;list-style:none}
summary::-webkit-details-marker{display:none}
summary span{flex:1;min-width:0}summary small{white-space:nowrap}
b{flex:none;width:86px;font-weight:650}
.passed{color:#1c6b3a}.failed,.bad{color:#b3261e}.flaky{color:#8a5a00}.skipped{color:var(--soft)}
ol{margin:0 0 14px;padding-left:118px}ul{margin:4px 0;padding-left:20px}
details>p{padding-left:98px;padding-bottom:12px;color:var(--soft)}
pre{overflow:auto;padding:12px;background:#f8f3f3;font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere}
img{max-width:100%;border:1px solid var(--line)}
@media(max-width:600px){summary{flex-wrap:wrap;gap:0 10px}b{width:auto}summary span{flex-basis:100%;order:1}ol{padding-left:22px}details>p{padding-left:0}}
`;

/** Returns whether everything passed and everything was cleaned up. */
export async function writeReport({
  resultsFile,
  output,
  startedAt,
  cleanup,
  interrupted,
  failure,
  serverLog,
}) {
  await writeFile(path.join(output, "may-chu.log"), serverLog);
  const results = await readFile(resultsFile, "utf8").then(JSON.parse, () => ({
    suites: [],
    errors: [
      { message: "Không có kết quả: bộ test dừng trước khi chạy xong." },
    ],
  }));
  const list = flows(results);
  const count = (state) => list.filter((flow) => flow.state === state).length;
  const clean = cleanup.database && cleanup.files && cleanup.server;
  const broken = (results.errors ?? []).map(({ message }) => plain(message));
  if (failure) broken.unshift(failure);
  const ok =
    !interrupted &&
    list.length > 0 &&
    !count("failed") &&
    !count("skipped") &&
    !broken.length &&
    clean;
  const duration = Date.now() - startedAt.getTime();
  const time = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(startedAt);
  const headline = !clean
    ? "Chưa dọn sạch dữ liệu thử"
    : interrupted
      ? "Bộ test bị dừng giữa chừng"
      : count("failed")
        ? "Có luồng bị lỗi"
        : !ok
          ? "Bộ test chưa chạy hết"
          : count("flaky")
            ? "Các luồng đều chạy được, có luồng chập chờn"
            : "Tất cả luồng đều đạt";
  const areas = [...new Set(list.map(({ area }) => area))];
  const sections = [];
  for (const area of areas) {
    const own = list.filter((flow) => flow.area === area);
    const passed = own.filter(({ state }) => state === "passed").length;
    sections.push(
      `<section><h2>${escape(area)} <small>${passed}/${own.length} đạt</small></h2>${(await Promise.all(own.map(flowHtml))).join("")}</section>`,
    );
  }
  const yes = (done) => (done ? "đã xóa" : "CHƯA XÓA ĐƯỢC");
  await writeFile(
    path.join(output, "bao-cao.html"),
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Báo cáo test tự động Elmee</title><style>${style}</style><main>
<h1>${headline}</h1>
<p class="soft">Báo cáo test tự động web Elmee · ${time} (giờ Việt Nam) · chạy trong ${seconds(duration)}</p>
<div class="sum"><div><strong>${list.length}</strong>lượt kiểm</div><div class="passed"><strong>${count("passed")}</strong>đạt</div><div class="${count("failed") ? "failed" : ""}"><strong>${count("failed")}</strong>lỗi</div><div><strong>${count("flaky")}</strong>chập chờn</div>${count("skipped") ? `<div><strong>${count("skipped")}</strong>chưa chạy</div>` : ""}</div>
${broken.map((message) => `<pre>${escape(message)}</pre>`).join("")}
<p class="soft">Bấm vào từng luồng để xem các bước đã kiểm.</p>
<h2>Dọn dữ liệu sau khi chạy</h2>
<ul><li>Database tạm${cleanup.rows === null ? "" : ` với ${cleanup.rows.toLocaleString("vi-VN")} dòng dữ liệu thử`}: ${yes(cleanup.database)}</li><li>Thư và tệp thử: ${yes(cleanup.files)}</li><li>Máy chủ thử: ${cleanup.server ? "đã tắt" : "CHƯA TẮT"}</li><li>Database và website thật của shop: không đụng tới</li></ul>
${sections.join("")}
<h2>Chưa kiểm được bằng bộ này</h2>
<ul><li>Gửi email qua dịch vụ thật và lưu ảnh ở kho thật: bộ test dùng hộp thư và kho ảnh giả trên máy.</li><li>Trình duyệt Safari và điện thoại thật: bộ test dùng Chromium, màn hình điện thoại là giả lập.</li><li>Cấu hình và dữ liệu đang có trên website thật.</li></ul>
</main></html>`,
  );
  const summary = `${headline}: ${count("passed")}/${list.length} đạt, ${count("failed")} lỗi, ${count("flaky")} chập chờn. Dữ liệu thử: ${clean ? `đã xóa${cleanup.rows === null ? "" : ` ${cleanup.rows} dòng`}` : "chưa dọn sạch"}.`;
  console.log(`\n${summary}\nBáo cáo: ${path.join(output, "bao-cao.html")}`);
  if (process.env.GITHUB_STEP_SUMMARY)
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      `### ${summary}\n\n${list.map(({ area, title, screen, state }) => `- ${labels[state] ?? state}: ${area}, ${title} (${screen})`).join("\n")}\n`,
    );
  return ok;
}
