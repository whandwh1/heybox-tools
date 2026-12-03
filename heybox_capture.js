/*
 * 小黑盒 Cookie 抓取脚本（Quantumult X / Surge / Loon 通用 rewrite 脚本）
 * 作用：命中 api.xiaoheihe.cn 的任意请求，把 pkey / x_xhh_tokenid / 设备字段抓出来，
 *      弹通知 + 存进持久化存储，供手工抄录或后续脚本读取。
 * 用法：配在 [rewrite_local] 里，type = script-request-header
 * 注意：只读取，不改写请求，$done({}) 原样放行。
 */

const KEY = "heybox_capture";

function q(url, name) {
  const m = url.match(new RegExp("[?&]" + name + "=([^&#]*)"));
  return m ? decodeURIComponent(m[1]) : "";
}

function cookieVal(ck, name) {
  const m = ck.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"));
  return m ? m[1] : "";
}

(function main() {
  const url = $request.url || "";
  const headers = $request.headers || {};
  const ck = headers.Cookie || headers.cookie || "";

  const pkey = cookieVal(ck, "pkey");
  const token = cookieVal(ck, "x_xhh_tokenid");

  // 设备字段：Android 用 imei，iOS 用 device_id（上游要求把 device_id 原值填进 imei）
  const imei = q(url, "imei") || q(url, "device_id");
  const deviceInfo = q(url, "device_info") || q(url, "device_model") || "";
  const osVersion = q(url, "os_version") || "";
  const dw = q(url, "dw") || "";
  const channel = q(url, "channel") || ""; // iOS 通常没有该字段

  if (!pkey || !token) {
    // 没有登录态就别打扰用户，可能是启动期的匿名请求
    $done({});
    return;
  }

  const parts = [
    `pkey=${pkey}`,
    `x_xhh_tokenid=${token}`,
    `imei=${imei}`,
    `device_info=${deviceInfo}`,
    `os_version=${osVersion}`,
    `dw=${dw}`,
  ];
  if (channel) parts.push(`channel=${channel}`);
  const ckLine = parts.join(";") + ";";

  const payload = {
    at: new Date().toISOString(),
    url: url,
    pkey: pkey,
    x_xhh_tokenid: token,
    imei: imei,
    device_info: deviceInfo,
    os_version: osVersion,
    dw: dw,
    channel: channel,
    heybox_ck: ckLine,
  };

  try {
    $prefs.setValueForKey(JSON.stringify(payload), KEY);
    $prefs.setValueForKey(ckLine, "heybox_ck");
  } catch (e) {
    /* 存储失败不影响通知 */
  }

  const host = (url.match(/^https?:\/\/([^/]+)/) || [, "?"])[1];
  $notify(
    "小黑盒 Cookie 已捕获",
    `${host}｜${imei ? "字段齐全" : "缺设备参数"}`,
    ckLine.length > 600 ? ckLine.slice(0, 600) + "…" : ckLine
  );

  $done({});
})();
