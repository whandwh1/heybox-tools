# 小黑盒 Cookie 抓取（Quantumult X）

在 iOS 上用 Quantumult X 的 rewrite 能力，从自己小盒黑 App 的 API 请求里把登录态抓出来，拼成一行可直接使用的 `heybox_ck`，供签到脚本 / 后续自动化使用。

**本仓库不含任何账号凭据**，只有抓取逻辑；抓到的 Cookie 存在你自己手机的 QX 持久化存储里。

## 文件

| 文件 | 作用 |
| --- | --- |
| `heybox_capture.js` | QX rewrite 脚本。命中 `api.xiaoheihe.cn` / `data.xiaoheihe.cn` 的请求，读取请求头里的 `pkey`、`x_xhh_tokenid`，配合 URL 上的设备参数拼出 `heybox_ck`，弹通知 + 存进 `$prefs` |
| `quantumultx.snippet.conf` | QX 配置片段。要合并进你自己的配置（`[mitm]` + `[rewrite_local]`），不是整份替换 |
| `make_ios_auth.js` | 把抓到的 Cookie 写成 `heybox_auth.json`（iOS 形态：不含 `channel`，`device_id` 原值填入 `imei`） |

## 用法（iOS + Quantumult X）

1. **装证书**：QX → MitM → 生成证书 → 安装描述文件 → 设置 → 通用 → 关于本机 → 证书信任设置 → 打开完全信任
2. **合并配置**：把 `quantumultx.snippet.conf` 里的两段分别并进 `[mitm]` 和 `[rewrite_local]`
   - `hostname` 行用逗号**追加**，不要新建第二行
   - 脚本路径按实际位置写：放 QX 根目录就是 `heybox_capture.js`，放 `Scripts/` 就是 `Scripts/heybox_capture.js`
3. **抓取**：QX 首页打开 MitM 与通知 → 打开小黑盒 App → 我 → 我的任务 → 我的钱包 → 明细
4. **取结果**：弹出「小黑盒 Cookie 已捕获」，正文那串就是 `heybox_ck`；同时已存进 `$prefs`，键名 `heybox_ck`

抓到的形态：

```
pkey=...;x_xhh_tokenid=...;imei=...;device_info=...;os_version=...;dw=...;
```

## 生成 heybox_auth.json

如果下游脚本需要文件而不是一行 Cookie：

```bash
node make_ios_auth.js "pkey=...;x_xhh_tokenid=..." "<device_id>" "<device_info>" "<os_version>" "<dw>"
# 例：
node make_ios_auth.js "pkey=abc;x_xhh_tokenid=def" \
     "8D3F2A1C-1F0A-4C77-9C2E-1234567890AB" "iPhone15,3" "17.5" "390"
```

输出到当前目录（或 `HEYBOX_HOME`）的 `heybox_auth.json`。iOS 与 Android 的差异都在这个脚本里处理好了：

- 不注入 Android 通用设备值
- 无 `channel` 字段时直接省略（不塞 `heybox_xiaomi`）
- iOS 的 `device_id` 原值写进 `imei` 字段

> `heybox_auth.json` 里有明文 Cookie，已在 `.gitignore` 里排除，别手滑提交。

## 注意

- 只读不改包：脚本最后 `$done({})` 原样放行，不会影响 App 正常请求
- 抓不到就说明当前请求是匿名态（没有 `pkey` / `x_xhh_tokenid`），重新登录小黑盒再触发一次
- 签到报签名错误时，优先核对 `device_info` / `os_version` / `dw` 是否为抓包请求里的原值，别自己臆造
- 仅用于自己账号的自动化，Cookie 等同于账号密码，别外发

## 许可

MIT
