#!/usr/bin/env node
/*
 * iOS 专用：把 QX 抓到的 Cookie 写成 heybox_auth.json
 * 与仓库自带 import_cookie.js 的区别：
 *   - 不注入 Android 通用设备值（M2012K11AC / 865166023456789 / heybox_xiaomi）
 *   - iOS 无 channel 字段时直接省略，不塞 heybox_xiaomi
 *   - iOS 的 device_id 原值写入 imei 字段（上游 README 明确要求）
 *
 * 用法：
 *   node make_ios_auth.js "<cookie串>" "<device_id>" "<device_info>" "<os_version>" "<dw>"
 * 示例：
 *   node make_ios_auth.js "pkey=abc;x_xhh_tokenid=def" \
 *        "8D3F2A1C-1F0A-4C77-9C2E-1234567890AB" "iPhone15,3" "17.5" "390"
 *
 * 输出：在当前目录（或 HEYBOX_HOME）写 heybox_auth.json
 */
const fs = require("fs");
const path = require("path");

function cookieMap(raw) {
  const m = new Map();
  String(raw)
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((kv) => {
      const i = kv.indexOf("=");
      if (i > 0) m.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim());
    });
  return m;
}

function main() {
  const [rawCk, deviceId, deviceInfo, osVersion, dw] = process.argv.slice(2);

  if (!rawCk || !deviceId || !deviceInfo || !osVersion || !dw) {
    console.error(
      JSON.stringify(
        {
          status: "ERROR",
          usage:
            'node make_ios_auth.js "<cookie串>" "<device_id>" "<device_info>" "<os_version>" "<dw>"',
        },
        null,
        2
      )
    );
    process.exit(1);
  }

  const map = cookieMap(rawCk);
  const pkey = map.get("pkey") || "";
  const token = map.get("x_xhh_tokenid") || "";
  if (!pkey || !token) {
    console.error(
      JSON.stringify(
        { status: "ERROR", reason: "Cookie 缺少 pkey 或 x_xhh_tokenid，确认抓的是已登录状态下的请求" },
        null,
        2
      )
    );
    process.exit(1);
  }

  const ROOT = process.env.HEYBOX_HOME
    ? path.resolve(process.env.HEYBOX_HOME)
    : process.cwd();

  // 尽量从上游解析 heybox_id；解析不到不阻塞
  let heyboxId = "";
  try {
    const up = path.join(ROOT, "src", "heybox", "cookie.js");
    if (fs.existsSync(up)) {
      heyboxId = require(up).decodePkeyToUserId(rawCk) || "";
    }
  } catch (e) {
    /* ignore */
  }

  // 注意：无 channel，符合 iOS 请求形态
  const heybox_ck = [
    `pkey=${pkey}`,
    `x_xhh_tokenid=${token}`,
    `imei=${deviceId}`,
    `device_info=${deviceInfo}`,
    `os_version=${osVersion}`,
    `dw=${dw}`,
  ].join(";") + ";";

  const payload = {
    updated_at: new Date().toISOString(),
    source: "make_ios_auth.js (quantumult x)",
    platform: "ios",
    heybox_id: heyboxId,
    cookie_fields: { pkey, x_xhh_tokenid: token },
    device: {
      imei: deviceId, // iOS: device_id 原值
      device_info: deviceInfo,
      os_version: osVersion,
      dw: dw,
      channel: "", // iOS 通常无此字段
    },
    device_fields_filled: [],
    heybox_ck,
  };

  const out = path.join(ROOT, "heybox_auth.json");
  fs.writeFileSync(out, JSON.stringify(payload, null, 2), "utf8");

  console.log(
    JSON.stringify(
      {
        status: "OK",
        file: out,
        heybox_id: heyboxId || "(未解析，可忽略)",
        platform: "ios",
        heybox_ck_preview: `pkey=${pkey.slice(0, 8)}…;x_xhh_tokenid=${token.slice(0, 8)}…;imei=${deviceId.slice(0, 8)}…`,
        note: "已省略 channel 字段；若后续签到报签名错误，先核对 device_info / os_version / dw 是否为抓包请求里的原值",
      },
      null,
      2
    )
  );
}

main();
